# -*- coding: utf-8 -*-
"""Six main themes, all derived from the four phrases in common.py."""
from common import *


# ============================================================================
# 1. shanhe 《山河序曲》  loop  24 bars @72 = 80.0s  (G major)
#    mountain / river / city / desk rotating; reprise full.
# ============================================================================
def track_shanhe():
    bpm = 72.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=101, ir='hall', wet=0.34, rms=-18.2)
    PADV = {'G': [55, 59, 62, 67], 'Em7': [52, 55, 59, 62], 'Cmaj7': [48, 55, 59, 64],
            'Dsus4': [50, 57, 62, 67], 'D': [50, 57, 62, 66], 'C': [48, 55, 60, 64]}
    ARP = {'G': [55, 62, 67, 71, 74, 79], 'Em7': [52, 59, 64, 67, 71, 76],
           'Cmaj7': [48, 55, 59, 64, 67, 71], 'Dsus4': [50, 57, 62, 67, 69, 74],
           'D': [50, 57, 62, 66, 69, 74], 'C': [48, 55, 60, 64, 67, 72]}
    ROOT = {'G': 43, 'Em7': 40, 'Cmaj7': 36, 'Dsus4': 38, 'D': 38, 'C': 36}
    secs = [
        (0, ['G', 'Em7', 'Cmaj7', 'Dsus4'], 'intro'),
        (4, ['G', 'G', 'Em7', 'D'], 'A'),
        (8, ['G', 'G', 'Em7', 'G'], 'B'),
        (12, ['Em7', 'C', 'G', 'D'], 'C'),
        (16, ['C', 'G', 'Em7', 'G'], 'D'),
        (20, ['G', 'G', 'Em7', 'D'], 'A2'),
    ]
    pad_cfg = {'intro': (0.085, 0.42), 'A': (0.10, 0.44), 'B': (0.095, 0.42),
               'C': (0.06, 0.36), 'D': (0.055, 0.34), 'A2': (0.125, 0.5)}
    for b0, prog, name in secs:
        pg, pv = pad_cfg[name]
        for i, v in enumerate(prog):
            tb = (b0 + i) * bar
            pad_notes(m, strings, PADV[v], tb, bar + 0.25, gain=pg, pan=0.0, wet=0.36,
                      vel=pv, kind='viola', attack=0.55, release=0.7, voices=3, bright=0.85)
            if name in ('A', 'B', 'A2'):
                pad_notes(m, strings, [ROOT[v]], tb, bar + 0.15, gain=pg * 0.95, pan=-0.08,
                          wet=0.32, vel=pv * 0.95, kind='cello', attack=0.5, release=0.6, voices=2, bright=0.8)
    # ---- piano accompaniment ----
    for b0, prog, name in secs:
        for i, v in enumerate(prog):
            tb = (b0 + i) * bar
            if name in ('intro', 'A', 'B', 'A2'):
                g = {'intro': 0.155, 'A': 0.13, 'B': 0.13, 'A2': 0.14}[name]
                cnt = 8 if name != 'intro' else 8
                arp_cycle(m, piano, ARP[v], tb, beat, step=0.5, count=cnt, gain=g, pan=-0.04,
                          wet=0.28, vel=0.48 if name != 'A2' else 0.55, dur_beats=1.5, direction='updown')
            elif name == 'D':
                arp_cycle(m, piano, ARP[v], tb, beat, step=1.0, count=4, gain=0.125, pan=-0.06,
                          wet=0.3, vel=0.44, dur_beats=2.2, direction='up')
            elif name == 'C':
                ch = PADV[v]
                for off in (0, 2):
                    for j, mm in enumerate(ch[:3]):
                        m.add(tb + off * beat, piano(mm - 12 if j == 0 else mm, 1.9 * beat, vel=0.42),
                              gain=0.085, pan=-0.1 + 0.05 * j, wet=0.26)
    # ---- bass ----
    for b0, prog, name in secs:
        for i, v in enumerate(prog):
            tb = (b0 + i) * bar
            r = ROOT[v]
            if name == 'intro':
                m.add(tb, bass(r, 3.6 * beat, vel=0.5), gain=0.16, pan=0.0, wet=0.22)
            elif name in ('A', 'B', 'A2'):
                m.add(tb, bass(r, 1.9 * beat, vel=0.6), gain=0.19, pan=0.0, wet=0.22)
                m.add(tb + 2 * beat, bass(r, 1.5 * beat, vel=0.5), gain=0.16, pan=0.0, wet=0.22)
                if name == 'A2' and i % 2 == 1:
                    m.add(tb + 3.5 * beat, bass(r + 7, 0.45 * beat, vel=0.45), gain=0.14, pan=0.0, wet=0.22)
            elif name == 'C':
                m.add(tb, bass(r, 1.4 * beat, vel=0.58), gain=0.19, pan=0.0, wet=0.22)
                m.add(tb + 2 * beat, bass(r, 1.4 * beat, vel=0.5), gain=0.17, pan=0.0, wet=0.22)
                m.add(tb + 3.5 * beat, bass(r + 7, 0.45 * beat, vel=0.44), gain=0.14, pan=0.0, wet=0.22)
            elif name == 'D':
                m.add(tb, bass(r, 3.5 * beat, vel=0.45), gain=0.15, pan=0.0, wet=0.24)
    # ---- melodies ----
    tA = 4 * bar
    play_phrase(m, strings, A_PHRASE, tA, beat, gain=0.17, pan=-0.12, wet=0.42, vel=0.58,
                kind='violin', attack=0.17, release=0.5, voices=3, bright=0.82, gate=0.98)
    play_phrase(m, brass, T(A_PHRASE, -12), tA, beat, gain=0.125, pan=0.18, wet=0.44, vel=0.5,
                kind='horn', attack=0.09, release=0.3, gate=0.95)
    tB = 8 * bar
    play_phrase(m, dizi, T(B_PHRASE, -12), tB, beat, gain=0.24, pan=0.14, wet=0.44, vel=0.62,
                kind='dizi', attack=0.06, release=0.26, gate=0.96)
    # soft harp-like plucks under the flute
    for i, v in enumerate(['G', 'G', 'Em7', 'G']):
        tb = tB + i * bar
        arp_cycle(m, pluck, ARP[v], tb, beat, step=1.0, count=4, gain=0.09, pan=0.22, wet=0.3,
                  vel=0.45, dur_beats=2.2, direction='up', kind='harp')
    tC = 12 * bar
    play_phrase(m, piano, C_PHRASE, tC, beat, gain=0.25, pan=0.03, wet=0.3, vel=0.62, gate=1.22, human=0.0)
    for i, v in enumerate(['Em7', 'C', 'G', 'D']):
        tb = tC + i * bar
        arp_cycle(m, pluck, ARP[v], tb, beat, step=0.5, count=8, gain=0.115, pan=0.16, wet=0.26,
                  vel=0.55, dur_beats=0.5, direction='up', kind='pizz')
        for j, ob in enumerate((0.5, 1.5, 2.5, 3.5)):
            m.add(tb + ob * beat, shaker(vel=0.30, decay=0.028, seed=10 + j), gain=0.075, pan=0.28, wet=0.2)
        m.add(tb + 2.5 * beat, woodblock(vel=0.28, f0=760), gain=0.05, pan=-0.22, wet=0.25)
        if i == 3:  # soft snare ghost to lift into section D
            pass
    tD = 16 * bar
    play_phrase(m, clarinet, T(D_PHRASE, -12), tD, beat, gain=0.265, pan=-0.05, wet=0.45, vel=0.6,
                attack=0.06, release=0.3, gate=0.97)
    # cello counter-line under clarinet
    for i, (v, mnote) in enumerate(zip(['C', 'G', 'Em7', 'G'], [48, 43, 40, 43])):
        tb = tD + i * bar
        ch = PADV[v]
        m.add(tb, strings(mnote, 3.6 * beat, vel=0.42, kind='cello', attack=0.6, release=0.7, voices=2, bright=0.8),
              gain=0.12, pan=0.16, wet=0.38)
        m.add(tb + 2 * beat, strings(ch[2], 1.7 * beat, vel=0.34, kind='cello', attack=0.5, release=0.5, voices=2, bright=0.8),
              gain=0.085, pan=-0.12, wet=0.4)
    # ---- reprise A2 ----
    tA2 = 20 * bar
    play_phrase(m, strings, A_PHRASE, tA2, beat, gain=0.18, pan=-0.14, wet=0.42, vel=0.6,
                kind='violin', attack=0.16, release=0.5, voices=3, bright=0.85, gate=0.98)
    play_phrase(m, brass, T(A_PHRASE, -12), tA2, beat, gain=0.145, pan=0.2, wet=0.44, vel=0.54,
                kind='horn', attack=0.085, release=0.3, gate=0.95)
    play_phrase(m, dizi, T(A_PHRASE, -12), tA2, beat, gain=0.12, pan=0.04, wet=0.45, vel=0.55,
                kind='dizi', attack=0.06, release=0.25, gate=0.96)
    for i in range(4):
        tb = tA2 + i * bar
        m.add(tb, taiko(vel=0.55, f0=60, dur=1.1), gain=0.095, pan=0.0, wet=0.45)
    m.add(tA2 - 1.8, cym_swell(vel=0.38, dur=3.0), gain=0.12, pan=0.0, wet=0.5)
    m.add(tA2, gong(vel=0.45, f0=112, dur=6.0), gain=0.10, pan=0.0, wet=0.5)
    return m


# ============================================================================
# 2. shitu 《漫漫仕途》  loop  28 bars @80 = 84.0s  (D major)
#    sparse county-level -> strings -> full bureau-level -> thin turn-around
# ============================================================================
def track_shitu():
    bpm = 80.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 28; dur = bars * bar
    m = Mix(dur, loop=True, seed=102, ir='chamber', wet=0.27, rms=-18.0)
    PADV = {'D': [50, 57, 62, 66], 'Bm7': [47, 54, 57, 62], 'A': [45, 52, 57, 61],
            'G': [43, 50, 55, 59], 'Em': [40, 47, 52, 55]}
    OST8 = {'D': [50, 57, 62, 66, 57, 62, 69, 66], 'Bm7': [47, 54, 59, 62, 54, 59, 66, 62],
            'A': [45, 52, 57, 61, 52, 57, 64, 61], 'G': [43, 50, 55, 59, 50, 55, 62, 59]}
    OST4 = {'D': [50, 57, 62, 66], 'Bm7': [47, 54, 59, 62], 'A': [45, 52, 57, 61], 'G': [43, 50, 55, 59]}
    ROOT = {'D': 38, 'Bm7': 35, 'A': 33, 'G': 31}
    # 28-bar chord map
    prog = (['D', 'D', 'Bm7', 'A', 'D', 'D', 'Bm7', 'D'] +
            ['Bm7', 'G', 'D', 'A', 'G', 'D', 'Bm7', 'D'] +
            ['D', 'D', 'Bm7', 'A', 'D', 'D', 'Bm7', 'D'] +
            ['G', 'D', 'Bm7', 'D'])
    # ---- pad layers (thicker from bar 8 onward) ----
    for i, v in enumerate(prog):
        tb = i * bar
        if 8 <= i < 24:
            rich = (16 <= i < 24)
            g = 0.095 if rich else 0.07
            pad_notes(m, strings, PADV[v], tb, bar + 0.15, gain=g, pan=0.0, wet=0.3, vel=0.42 if rich else 0.36,
                      kind='viola', attack=0.5, release=0.6, voices=3, bright=0.8)
            m.add(tb, strings(ROOT[v] + 12, bar * 0.95, vel=0.4, kind='cello', attack=0.5, release=0.6, voices=2, bright=0.8),
                  gain=0.085, pan=0.12, wet=0.28)
            if rich:
                hi = [x + 12 for x in PADV[v][2:]]
                pad_notes(m, strings, hi, tb, bar + 0.15, gain=0.055, pan=0.05, wet=0.34, vel=0.36,
                          kind='violin', attack=0.6, release=0.6, voices=2, bright=0.78)
        elif i >= 24:
            pad_notes(m, strings, PADV[v], tb, bar + 0.1, gain=0.05, pan=0.0, wet=0.3, vel=0.32,
                      kind='viola', attack=0.6, release=0.6, voices=2, bright=0.75)
    # ---- piano ostinato ----
    for i, v in enumerate(prog):
        tb = i * bar
        if i < 8 or i >= 24:
            pat = OST4[v]
            for j, mm in enumerate(pat):
                vel = 0.46 if j == 0 else (0.4 if j % 2 else 0.43)
                m.add(tb + j * beat + j * 0.008, piano(mm, 1.15 * beat, vel=vel), gain=0.145,
                      pan=-0.06, wet=0.28)
        else:
            pat = OST8[v]
            rich = 16 <= i < 24
            for j, mm in enumerate(pat):
                vel = (0.52 if j == 0 else 0.42) if rich else (0.46 if j == 0 else 0.38)
                m.add(tb + j * 0.5 * beat + (j % 2) * 0.006, piano(mm, 0.95 * beat, vel=vel),
                      gain=0.135 if rich else 0.125, pan=-0.06, wet=0.28)
    # ---- bass ----
    for i, v in enumerate(prog):
        tb = i * bar
        r = ROOT[v]
        m.add(tb, bass(r, 1.85 * beat, vel=0.58), gain=0.2, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(r, 1.4 * beat, vel=0.48), gain=0.17, pan=0.0, wet=0.2)
        if i >= 8 and i < 24:
            m.add(tb + 3.5 * beat, bass(r + 7, 0.45 * beat, vel=0.44), gain=0.14, pan=0.0, wet=0.2)
    # ---- clock-like woodblock + light shaker in fuller sections ----
    for i in range(28):
        tb = i * bar
        if i < 16 or i >= 24:
            for j, ob in enumerate((0.5, 1.5, 2.5, 3.5)):
                m.add(tb + ob * beat, woodblock(vel=0.27 if ob in (1.5, 3.5) else 0.2, f0=880 + 40 * (j % 2)),
                      gain=0.042, pan=0.26, wet=0.24)
        if 8 <= i < 24 or 24 <= i < 28:
            for j, ob in enumerate((0.5, 1.5, 2.5, 3.5)):
                m.add(tb + ob * beat, shaker(vel=0.28, decay=0.026, seed=20 + j), gain=0.052,
                      pan=0.22, wet=0.2)
    # ---- melodies ----
    # 0-3 A on clarinet (simple)
    play_phrase(m, clarinet, T(A_PHRASE, -5), 0 * bar, beat, gain=0.25, pan=-0.08, wet=0.4, vel=0.58,
                attack=0.055, release=0.24, gate=0.96)
    # 4-7 B on clarinet
    play_phrase(m, clarinet, T(B_PHRASE, -5), 4 * bar, beat, gain=0.24, pan=-0.08, wet=0.4, vel=0.56,
                attack=0.055, release=0.24, gate=0.96)
    # 8-11 C on clarinet, viola doubles softly
    play_phrase(m, clarinet, T(C_PHRASE, -5), 8 * bar, beat, gain=0.25, pan=-0.08, wet=0.4, vel=0.6,
                attack=0.055, release=0.24, gate=0.96)
    play_phrase(m, strings, T(C_PHRASE, -5), 8 * bar, beat, gain=0.105, pan=0.16, wet=0.4, vel=0.42,
                kind='viola', attack=0.35, release=0.45, voices=2, bright=0.8, gate=0.98)
    # 12-15 D on horn
    play_phrase(m, brass, T(D_PHRASE, -17), 12 * bar, beat, gain=0.16, pan=0.16, wet=0.42, vel=0.52,
                kind='horn', attack=0.09, release=0.28, gate=0.95)
    play_phrase(m, clarinet, T(D_PHRASE, -5), 12 * bar, beat, gain=0.16, pan=-0.08, wet=0.4, vel=0.52,
                attack=0.055, release=0.24, gate=0.96)
    # 16-19 A full: strings + horn
    play_phrase(m, strings, T(A_PHRASE, -5), 16 * bar, beat, gain=0.185, pan=-0.14, wet=0.4, vel=0.6,
                kind='violin', attack=0.15, release=0.45, voices=3, bright=0.85, gate=0.98)
    play_phrase(m, brass, T(A_PHRASE, -17), 16 * bar, beat, gain=0.14, pan=0.18, wet=0.42, vel=0.52,
                kind='horn', attack=0.085, release=0.28, gate=0.95)
    # 20-23 B full: strings + dizi
    play_phrase(m, strings, T(B_PHRASE, -5), 20 * bar, beat, gain=0.18, pan=-0.14, wet=0.4, vel=0.58,
                kind='violin', attack=0.15, release=0.45, voices=3, bright=0.85, gate=0.98)
    play_phrase(m, dizi, T(B_PHRASE, -17), 20 * bar, beat, gain=0.14, pan=0.1, wet=0.42, vel=0.55,
                kind='dizi', attack=0.06, release=0.25, gate=0.96)
    for i in range(16, 24):
        tb = i * bar
        m.add(tb, taiko(vel=0.42, f0=58, dur=1.0), gain=0.07, pan=0.0, wet=0.42)
    m.add(16 * bar - 1.6, cym_swell(vel=0.32, dur=2.6), gain=0.09, pan=0.0, wet=0.5)
    # 24-27 D on clarinet (thin turn-around)
    play_phrase(m, clarinet, T(D_PHRASE, -5), 24 * bar, beat, gain=0.23, pan=-0.06, wet=0.4, vel=0.54,
                attack=0.055, release=0.24, gate=0.96)
    return m


# ============================================================================
# 3. anliu 《暗流》  loop  24 bars @66 = 87.27s  (C minor)
#    low strings ostinato + distant footsteps + viola line
# ============================================================================
def track_anliu():
    bpm = 66.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=103, ir='hall', wet=0.42, rms=-19.0)
    # 4-bar cycle x6 : Cm | Abmaj7 | Fm6 | Gsus4
    cyc = [('Cm', 36, [36, 43, 46, 51]),      # C2, G2, Bb2, Eb3
           ('Abmaj7', 44, [44, 51, 55, 48]),  # Ab2, Eb3, G3, C3
           ('Fm6', 41, [41, 48, 50, 44]),     # F2, C3, D3, Ab2
           ('Gsus4', 43, [43, 50, 48, 45])]   # G2, D3, C3, A2
    prog = [cyc[i % 4] for i in range(bars)]
    # drone pads
    for i in range(0, bars, 4):
        tb = i * bar
        m.add(tb, pad_synth(36, 4 * bar + 0.6, vel=0.5, attack=2.0, release=2.0, bright=0.25, seed=i),
              gain=0.11, pan=-0.08, wet=0.35)
        m.add(tb, pad_synth(43, 4 * bar + 0.6, vel=0.38, attack=2.4, release=2.0, bright=0.2, seed=i + 1),
              gain=0.075, pan=0.12, wet=0.35)
    # low string ostinato in 8ths
    for i, (nm, root, tones) in enumerate(prog):
        tb = i * bar
        pat = [tones[0], tones[0], tones[0] + 7, tones[0], tones[0], tones[0], tones[0] + 12, tones[0] + 7]
        for j, mm in enumerate(pat):
            v = 0.55 if j in (0, 4) else 0.42
            m.add(tb + j * 0.5 * beat + (0.006 if j % 2 else 0), strings(mm, 0.45 * beat, vel=v, kind='cello',
                  attack=0.035, release=0.16, voices=2, bright=0.72, vib=0.4),
                  gain=0.18, pan=-0.12, wet=0.32)
        # sustained upper fifth swell
        m.add(tb, strings(tones[1] + 12, 3.8 * beat, vel=0.36, kind='viola', attack=0.7, release=0.7, voices=2, bright=0.7, vib=0.6),
              gain=0.085, pan=0.2, wet=0.45)
        # upright bass
        m.add(tb, bass(tones[0], 1.9 * beat, vel=0.55), gain=0.158, pan=0.05, wet=0.2)
        m.add(tb + 2 * beat, bass(tones[0], 1.6 * beat, vel=0.45), gain=0.14, pan=0.05, wet=0.2)
        # distant footsteps on each beat, alternating sides
        for j in range(4):
            st = tb + j * beat + (0.012 if j == 2 else 0)
            foot = drum_low(f0=68.0, dur=0.42, vel=0.5 if j in (0, 2) else 0.42, decay=0.065, click=0.055, seed=300 + i * 4 + j)
            m.add(st, foot, gain=0.11, pan=(-0.16 if j % 2 == 0 else 0.16), wet=0.72)
    # sparse low piano drops
    drops = [(0, 55, 0.36), (2.5, 62, 0.3), (5, 63, 0.34), (7.5, 67, 0.3), (10, 60, 0.33), (13.5, 55, 0.3),
             (16.5, 62, 0.35), (19, 60, 0.3), (21.5, 63, 0.32), (23.5, 55, 0.28)]
    for bi, mm, v in drops:
        m.add(bi * bar, piano(mm, 3.0 * beat, vel=v, bright=0.85), gain=0.135, pan=0.05, wet=0.5)
    # viola line (bars 8-23): 8-bar phrase played twice, second time doubled by cello an octave down
    mel = [
        (0, 67, 2), (2, 70, 1), (3, 72, 1),
        (4, 75, 1.5), (5.5, 74, 0.5), (6, 72, 1), (7, 68, 1),
        (8, 65, 1), (9, 68, 1), (10, 72, 1), (11, 74, 1),
        (12, 74, 1.5), (13.5, 72, 0.5), (14, 67, 2),
        (16, 67, 1), (17, 70, 1), (18, 72, 1), (19, 75, 1),
        (20, 74, 2), (22, 72, 1), (23, 68, 1),
        (24, 72, 1), (25, 70, 1), (26, 68, 1), (27, 65, 1),
        (28, 67, 2), (30, 65, 1), (31, 62, 1),
    ]
    for rep, t0 in enumerate((8 * bar, 16 * bar)):
        play_phrase(m, strings, mel, t0, beat, gain=0.15, pan=0.12, wet=0.48, vel=0.46,
                    kind='viola', attack=0.55, release=0.65, voices=3, bright=0.75, vib=0.8, gate=0.99)
        if rep == 1:
            play_phrase(m, strings, [(b, mm - 12, d) for b, mm, d in mel], t0, beat, gain=0.09, pan=-0.18,
                        wet=0.48, vel=0.4, kind='cello', attack=0.65, release=0.7, voices=2, bright=0.7, vib=0.7, gate=0.99)
    # subtle low swell into bar 16
    m.add(16 * bar - 2.2, cym_swell(vel=0.18, dur=3.2), gain=0.07, pan=0.0, wet=0.6)
    m.add(16 * bar, gong(vel=0.28, f0=88, dur=6.0, seed=5), gain=0.065, pan=0.0, wet=0.55)
    return m


# ============================================================================
# 4. renjian 《人间烟火》  loop  32 bars @92 = 83.48s  (F major)
# ============================================================================
def track_renjian():
    bpm = 92.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 32; dur = bars * bar
    m = Mix(dur, loop=True, seed=104, ir='chamber', wet=0.26, rms=-17.8)
    GTR = {'F': [53, 60, 65, 69, 72, 69, 65, 60], 'Bb': [46, 53, 58, 62, 65, 62, 58, 53],
           'Dm7': [50, 57, 62, 65, 69, 65, 62, 57], 'C': [48, 55, 60, 64, 67, 64, 60, 55],
           'C7': [48, 55, 58, 64, 67, 64, 58, 55]}
    PADV = {'F': [53, 57, 60, 65], 'Bb': [46, 53, 58, 62], 'Dm7': [50, 57, 60, 65],
            'C': [48, 55, 60, 64], 'C7': [48, 55, 60, 64]}
    ROOT = {'F': 41, 'Bb': 34, 'Dm7': 38, 'C': 36, 'C7': 36}
    prog = (['F', 'Bb', 'F', 'C'] +               # 0-3 intro
            ['F', 'F', 'Dm7', 'C'] +              # 4-7 A
            ['F', 'F', 'Dm7', 'F'] +              # 8-11 B
            ['Dm7', 'Bb', 'F', 'C'] +             # 12-15 C
            ['Bb', 'F', 'Dm7', 'F'] +             # 16-19 D
            ['F', 'F', 'Dm7', 'C'] +              # 20-23 A'
            ['F', 'F', 'Dm7', 'F'] +              # 24-27 B'
            ['F', 'Bb', 'F', 'C'])                # 28-31 outro
    # ---- warm pad + bass ----
    for i, v in enumerate(prog):
        tb = i * bar
        g = 0.075 if (8 <= i < 20 or 20 <= i < 28) else 0.06
        pad_notes(m, strings, PADV[v], tb, bar + 0.15, gain=g, pan=0.0, wet=0.28, vel=0.36,
                  kind='viola', attack=0.6, release=0.6, voices=2, bright=0.75)
        r = ROOT[v]
        m.add(tb, bass(r, 1.8 * beat, vel=0.58), gain=0.185, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(r, 1.4 * beat, vel=0.48), gain=0.155, pan=0.0, wet=0.2)
        if i % 4 == 3:
            m.add(tb + 3.5 * beat, bass(r + 7, 0.45 * beat, vel=0.44), gain=0.13, pan=0.0, wet=0.2)
    # ---- guitar arpeggios ----
    for i, v in enumerate(prog):
        tb = i * bar
        quiet = (i < 4 or i >= 28)
        for j, mm in enumerate(GTR[v]):
            vel = 0.52 if j == 0 else (0.42 if j % 2 else 0.46)
            if quiet and j >= 4:
                vel *= 0.9
            m.add(tb + j * 0.5 * beat + (0.004 if j % 2 else 0), pluck(mm, 1.25 * beat, vel=vel, kind='guitar'),
                  gain=0.16 if not quiet else 0.15, pan=-0.14, wet=0.24)
        # shaker brush offbeats
        for j, ob in enumerate((0.5, 1.5, 2.5, 3.5)):
            m.add(tb + ob * beat, shaker(vel=0.26 + 0.05 * (j % 2), decay=0.032, seed=40 + j),
                  gain=0.048, pan=0.26, wet=0.2)
        if not quiet:
            m.add(tb + 1.5 * beat, woodblock(vel=0.24, f0=720), gain=0.04, pan=0.18, wet=0.22)
            m.add(tb + 3.5 * beat, woodblock(vel=0.20, f0=820), gain=0.035, pan=-0.18, wet=0.22)
    # piano comping chords soft (bars 12-27)
    for i in range(12, 28):
        v = prog[i]; tb = i * bar
        if i in (12, 13, 14, 15, 16, 17, 18, 19, 24, 25, 26, 27):
            ch = [x + 12 if k == 0 else x for k, x in enumerate(PADV[v])]
            for k, mm in enumerate(ch):
                m.add(tb + (0.0 if k == 0 else 0.02 * k), piano(mm, 2.2 * beat, vel=0.38), gain=0.075,
                      pan=0.08, wet=0.26)
    # ---- melodies (F major = theme shift -2) ----
    play_phrase(m, piano, T(A_PHRASE, -2), 4 * bar, beat, gain=0.235, pan=0.03, wet=0.3, vel=0.6, gate=1.2)
    play_phrase(m, dizi, T(B_PHRASE, -14), 8 * bar, beat, gain=0.23, pan=0.1, wet=0.4, vel=0.58,
                kind='dizi', attack=0.06, release=0.24, gate=0.96)
    play_phrase(m, clarinet, T(C_PHRASE, -14), 12 * bar, beat, gain=0.235, pan=-0.05, wet=0.36, vel=0.56,
                attack=0.05, release=0.24, gate=0.96)
    play_phrase(m, piano, T(D_PHRASE, -2), 16 * bar, beat, gain=0.245, pan=0.02, wet=0.3, vel=0.62, gate=1.2)
    play_phrase(m, strings, T(A_PHRASE, -2), 20 * bar, beat, gain=0.155, pan=-0.12, wet=0.36, vel=0.52,
                kind='violin', attack=0.2, release=0.5, voices=3, bright=0.8, gate=0.98)
    play_phrase(m, clarinet, T(B_PHRASE, -14), 24 * bar, beat, gain=0.225, pan=0.05, wet=0.36, vel=0.56,
                attack=0.05, release=0.24, gate=0.96)
    # gentle closing piano phrase into loop
    play_phrase(m, piano, T(A_PHRASE[:7], -2), 28 * bar, beat, gain=0.19, pan=0.0, wet=0.3, vel=0.5, gate=1.25)
    return m


# ============================================================================
# 5. shidai 《时代回响》  loop  20 bars @60 = 80.0s  (Eb major, broad)
# ============================================================================
def track_shidai():
    bpm = 60.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=105, ir='grand', wet=0.42, rms=-18.2)
    PADV = {'Eb': [51, 55, 58, 63], 'Cm7': [48, 51, 55, 58], 'Bb': [46, 53, 58, 62],
            'Ab': [44, 51, 56, 60], 'Bb7sus': [46, 53, 56, 60]}
    ROOT = {'Eb': 39, 'Cm7': 36, 'Bb': 34, 'Ab': 32, 'Bb7sus': 34}
    prog = (['Eb', 'Bb', 'Cm7', 'Ab'] +                 # 0-3 intro
            ['Eb', 'Eb', 'Cm7', 'Bb'] +                 # 4-7 A
            ['Eb', 'Eb', 'Cm7', 'Eb'] +                 # 8-11 B
            ['Cm7', 'Ab', 'Eb', 'Bb'] +                 # 12-15 C
            ['Ab', 'Eb', 'Cm7', 'Bb7sus'])              # 16-19 A' (A phrase ending on Bb)
    for i, v in enumerate(prog):
        tb = i * bar
        full = 16 <= i
        g = 0.12 if full else 0.095
        pad_notes(m, strings, PADV[v], tb, bar + 0.35, gain=g, pan=0.0, wet=0.42, vel=0.46 if full else 0.4,
                  kind='viola', attack=0.7, release=0.9, voices=3, bright=0.85)
        pad_notes(m, strings, [x + 12 for x in PADV[v][1:]], tb, bar + 0.35, gain=0.06 if full else 0.045,
                  pan=0.04, wet=0.48, vel=0.4, kind='violin', attack=0.85, release=0.9, voices=2, bright=0.78)
        m.add(tb, strings(ROOT[v] + 12, bar + 0.2, vel=0.42, kind='cello', attack=0.6, release=0.8, voices=2, bright=0.8),
              gain=0.09, pan=0.12, wet=0.38)
        # choir soft pad 'oo' / 'oh'
        for k, mm in enumerate(PADV[v][:3]):
            m.add(tb, choir(mm + 12, bar * 0.92, vel=0.34 if full else 0.28, vowel='oh' if i < 12 else 'ah',
                            attack=0.9, release=1.2, voices=3, seed=500 + i * 3 + k),
                  gain=0.065 if full else 0.05, pan=-0.15 + 0.15 * k, wet=0.5)
    # slow piano arpeggios
    for i, v in enumerate(prog):
        tb = i * bar
        ch = PADV[v]
        notes = [ch[0], ch[1], ch[2], ch[3], ch[2] + 12, ch[3]]
        for j, mm in enumerate(notes):
            m.add(tb + j * 0.75 * beat + 0.01 * j, piano(mm, 2.8 * beat, vel=0.42 if j else 0.5),
                  gain=0.125, pan=-0.05, wet=0.4)
        m.add(tb, bass(ROOT[v], 3.4 * beat, vel=0.52), gain=0.17, pan=0.0, wet=0.22)
        # soft distant bell sparkles
        if i % 2 == 1:
            m.add(tb + 2 * beat, celesta(ch[2] + 24, 2.0, vel=0.26, seed=i), gain=0.06, pan=0.25, wet=0.55)
    # ---- melodies ----
    # A on horn (warm, broad)
    play_phrase(m, brass, T(A_PHRASE, -16), 4 * bar, beat, gain=0.19, pan=0.12, wet=0.48, vel=0.52,
                kind='horn', attack=0.11, release=0.35, gate=0.97)
    m.add(4 * bar - 0.5, cym_swell(vel=0.28, dur=3.0), gain=0.075, pan=0.0, wet=0.55)
    # B on viola/strings + celesta doubling
    play_phrase(m, strings, T(B_PHRASE, -16), 8 * bar, beat, gain=0.18, pan=-0.12, wet=0.46, vel=0.5,
                kind='viola', attack=0.3, release=0.55, voices=3, bright=0.82, gate=0.98)
    play_phrase(m, celesta, T(B_PHRASE, -4), 8 * bar, beat, gain=0.075, pan=0.2, wet=0.5, vel=0.42,
                release=1.0, gate=1.1)
    # C on piano with cello counter
    play_phrase(m, piano, T(C_PHRASE, -16), 12 * bar, beat, gain=0.225, pan=0.03, wet=0.36, vel=0.58, gate=1.25)
    for i, (v, mm) in enumerate(zip(['Cm7', 'Ab', 'Eb', 'Bb'], [48, 44, 39, 46])):
        m.add((12 + i) * bar, strings(mm, 3.7 * beat, vel=0.4, kind='cello', attack=0.6, release=0.7, voices=2, bright=0.8),
              gain=0.1, pan=0.18, wet=0.4)
    # A' full: strings + horn + choir + celesta
    play_phrase(m, strings, T(A_PHRASE, -4), 16 * bar, beat, gain=0.175, pan=-0.14, wet=0.46, vel=0.56,
                kind='violin', attack=0.2, release=0.55, voices=3, bright=0.84, gate=0.98)
    play_phrase(m, brass, T(A_PHRASE, -16), 16 * bar, beat, gain=0.15, pan=0.18, wet=0.48, vel=0.52,
                kind='horn', attack=0.1, release=0.32, gate=0.97)
    m.add(16 * bar - 1.8, cym_swell(vel=0.36, dur=3.2), gain=0.09, pan=0.0, wet=0.55)
    m.add(16 * bar, gong(vel=0.28, f0=86, dur=6.0), gain=0.07, pan=0.0, wet=0.55)
    # soft timpani downbeats in A'
    for i in range(16, 20):
        m.add(i * bar, drum_low(f0=52, dur=1.4, vel=0.45, decay=0.35, click=0.06), gain=0.07, pan=0.0, wet=0.5)
    return m


# ============================================================================
# 6. luomu 《落幕之后》  single  7 variations x 4 bars @80 = 84s + 2s tail
#    success / ideal / blocked / peak / lonely / regret / legacy
# ============================================================================
def track_luomu():
    bpm = 80.0; beat = 60.0 / bpm; bar = 4 * beat; sec = 4 * bar  # 12.0 s
    dur = 7 * sec + 2.0  # 86.0 s
    m = Mix(dur, loop=False, seed=106, ir='grand', wet=0.36, rms=-18.2)
    # helper for sustained pads per section

    def pad_section(t0, chords, voic, inst=strings, kind='viola', gain=0.09, vel=0.4, **kw):
        for i, v in enumerate(chords):
            pad_notes(m, inst, voic[v], t0 + i * bar, bar + 0.3, gain=gain, pan=0.0, wet=0.42,
                      vel=vel, kind=kind, attack=0.5, release=0.8, voices=3, bright=0.85, **kw)

    # ---- 1. 功成名就 (success) : D phrase, G major, warm, settled ----
    t0 = 0 * sec
    V1 = {'C': [48, 55, 60, 64], 'G': [55, 59, 62, 67], 'Em7': [52, 55, 59, 62]}
    R1 = {'C': 36, 'G': 43, 'Em7': 40}
    ch1 = ['C', 'G', 'Em7', 'G']
    pad_section(t0, ch1, V1, gain=0.085, vel=0.42)
    play_phrase(m, piano, D_PHRASE, t0, beat, gain=0.25, pan=0.0, wet=0.34, vel=0.63, gate=1.2)
    play_phrase(m, brass, T(D_PHRASE, -12), t0, beat, gain=0.11, pan=0.15, wet=0.45, vel=0.45,
                kind='horn', attack=0.1, release=0.3, gate=0.96)
    for i, v in enumerate(ch1):
        tb = t0 + i * bar
        m.add(tb, bass(R1[v], 3.4 * beat, vel=0.55), gain=0.18, pan=0.0, wet=0.24)
        arp_cycle(m, piano, [x + 12 for x in V1[v]] + [V1[v][1] + 12], tb, beat, step=0.5, count=8,
                  gain=0.085, pan=-0.1, wet=0.3, vel=0.4, dur_beats=1.2, direction='updown')
    m.add(t0 + 3 * bar, drum_low(f0=55, dur=1.6, vel=0.42, decay=0.4, click=0.05), gain=0.06, pan=0.0, wet=0.45)

    # ---- 2. 理想实现 (ideals) : A phrase, bright, flute + strings + harp ----
    t0 = 1 * sec
    V2 = {'G': [55, 59, 62, 67], 'Cmaj7': [48, 55, 59, 64], 'Em7': [52, 55, 59, 62]}
    R2 = {'G': 43, 'Cmaj7': 36, 'Em7': 40}
    ch2 = ['G', 'Cmaj7', 'Em7', 'G']
    pad_section(t0, ch2, V2, gain=0.09, vel=0.44)
    pad_section(t0, ch2, {k: [x + 12 for x in v[1:]] for k, v in V2.items()}, kind='violin', gain=0.055, vel=0.38)
    play_phrase(m, dizi, T(A_PHRASE, -12), t0, beat, gain=0.24, pan=0.08, wet=0.44, vel=0.6,
                kind='dizi', attack=0.055, release=0.24, gate=0.96)
    play_phrase(m, strings, T(A_PHRASE, -12), t0, beat, gain=0.115, pan=-0.12, wet=0.44, vel=0.46,
                kind='violin', attack=0.18, release=0.5, voices=2, bright=0.8, gate=0.98)
    for i, v in enumerate(ch2):
        tb = t0 + i * bar
        m.add(tb, bass(R2[v], 3.4 * beat, vel=0.52), gain=0.155, pan=0.0, wet=0.24)
        arp_cycle(m, pluck, V2[v], tb, beat, step=0.5, count=8, gain=0.09, pan=0.18, wet=0.36,
                  vel=0.46, dur_beats=1.4, direction='updown', kind='harp')
    for j in range(8):
        m.add(t0 + j * 2 * beat, celesta(86 if j % 2 == 0 else 91, 1.5, vel=0.25), gain=0.055, pan=0.22, wet=0.55)

    # ---- 3. 改革受阻 (reform blocked) : C phrase in G minor, unresolved ----
    t0 = 2 * sec
    Cm = to_minor_g(C_PHRASE)
    V3 = {'Gm': [55, 58, 62, 67], 'Cm': [48, 55, 60, 63], 'Eb': [51, 58, 63, 67], 'Dsus4': [50, 57, 62, 67]}
    R3 = {'Gm': 43, 'Cm': 36, 'Eb': 39, 'Dsus4': 38}
    ch3 = ['Gm', 'Cm', 'Eb', 'Dsus4']
    pad_section(t0, ch3, V3, gain=0.085, vel=0.38)
    for i, v in enumerate(ch3):
        tb = t0 + i * bar
        m.add(tb, bass(R3[v], 3.4 * beat, vel=0.5), gain=0.165, pan=0.0, wet=0.24)
        for j in range(8):  # low nervous pulse from ostinato
            m.add(tb + j * 0.5 * beat, piano(R3[v] + 24 + (7 if j % 4 == 2 else 0), 0.6 * beat, vel=0.34),
                  gain=0.085, pan=-0.12, wet=0.28)
    play_phrase(m, strings, [(b, mm - 12, d) for b, mm, d in Cm], t0, beat, gain=0.17, pan=0.06, wet=0.44,
                vel=0.5, kind='cello', attack=0.3, release=0.5, voices=3, bright=0.82, vib=0.7, gate=0.98)
    # dissonant held tension note at section end
    m.add(t0 + 3 * bar + 2 * beat, strings(61, 2.1 * beat, vel=0.36, kind='viola', attack=0.6, release=0.7, voices=2, bright=0.8),
          gain=0.07, pan=-0.16, wet=0.45)

    # ---- 4. 权力巅峰 (peak power) : D minor, low brass + strings + lonely high piano ----
    t0 = 3 * sec
    V4 = {'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62], 'F': [41, 48, 53, 57], 'C': [48, 55, 60, 64]}
    R4 = {'Dm': 38, 'Bb': 34, 'F': 41, 'C': 36}
    ch4 = ['Dm', 'Bb', 'F', 'C']
    pad_section(t0, ch4, V4, gain=0.09, vel=0.44)
    play_phrase(m, strings, [(b, mm - 12, d) for b, mm, d in to_minor_g(A_PHRASE)], t0, beat, gain=0.17,
                pan=-0.1, wet=0.46, vel=0.52, kind='violin', attack=0.18, release=0.5, voices=3, bright=0.84, gate=0.98)
    for i, v in enumerate(ch4):
        tb = t0 + i * bar
        ch = V4[v]
        # low brass chorale
        for k, mm in enumerate(ch[:3]):
            m.add(tb, brass(mm - 12, 3.7 * beat, vel=0.46, kind='trombone' if k == 0 else 'horn', attack=0.12, release=0.35),
                  gain=0.1 if k == 0 else 0.085, pan=-0.1 + 0.14 * k, wet=0.45)
        m.add(tb, bass(R4[v], 3.5 * beat, vel=0.6), gain=0.19, pan=0.0, wet=0.24)
        m.add(tb, drum_low(f0=50, dur=1.5, vel=0.42, decay=0.38, click=0.05), gain=0.075, pan=0.0, wet=0.48)
    # lonely high piano line (distant)
    lonely = [(0, 81, 1), (1, 83, 1), (2, 86, 1.5), (3.5, 88, 0.5), (4, 86, 2), (6, 83, 2),
              (8, 81, 1), (9, 79, 1), (10, 77, 2), (12, 76, 1), (13, 79, 1), (14, 79, 2)]
    for b, mm, d in lonely:
        m.add(t0 + b * beat, piano(mm, d * beat * 1.1, vel=0.5, bright=1.1), gain=0.16, pan=0.18, wet=0.55)

    # ---- 5. 孤独退场 (lonely exit) : solo piano, G minor, sparse ----
    t0 = 4 * sec
    solo = [(0, 62, 2), (2, 67, 1), (3, 70, 1), (4, 72, 2), (6, 70, 1), (7, 67, 1),
            (8, 65, 2), (10, 63, 1), (11, 62, 1), (12, 60, 1), (13, 58, 1), (14, 55, 2)]
    # bass pedal
    for i, mm in enumerate([43, 39, 36, 43]):
        m.add(t0 + i * bar, piano(mm - 12 + 0, 3.7 * beat, vel=0.42, bright=0.8), gain=0.15, pan=-0.05, wet=0.4)
        m.add(t0 + i * bar, piano(mm, 3.7 * beat, vel=0.36, bright=0.8), gain=0.12, pan=0.05, wet=0.4)
    for b, mm, d in solo:
        m.add(t0 + b * beat + 0.01, piano(mm, d * beat * 1.3, vel=0.48, bright=0.9), gain=0.27, pan=0.02, wet=0.42)
    # a single fading cello breath at the end
    m.add(t0 + 3 * bar, strings(55, 3.6 * beat, vel=0.32, kind='cello', attack=0.9, release=1.0, voices=2, bright=0.7),
          gain=0.085, pan=0.14, wet=0.5)

    # ---- 6. 遗憾离去 (regret) : cello + piano, G minor lament bass G-F-Eb-D ----
    t0 = 5 * sec
    Dm = to_minor_g(D_PHRASE)
    V6 = {'Gm': [43, 55, 58, 62], 'F': [41, 53, 57, 60], 'Eb': [39, 51, 55, 58], 'D7sus': [38, 50, 55, 57]}
    R6 = {'Gm': 43, 'F': 41, 'Eb': 39, 'D7sus': 38}
    ch6 = ['Gm', 'F', 'Eb', 'D7sus']
    for i, v in enumerate(ch6):
        tb = t0 + i * bar
        m.add(tb, bass(R6[v], 3.6 * beat, vel=0.48), gain=0.16, pan=0.0, wet=0.24)
        pad_notes(m, strings, V6[v], tb, bar + 0.3, gain=0.065, pan=0.0, wet=0.42, vel=0.36,
                  kind='viola', attack=0.7, release=0.8, voices=2, bright=0.8)
    play_phrase(m, strings, [(b, mm - 12, d) for b, mm, d in Dm], t0, beat, gain=0.185, pan=0.08, wet=0.46,
                vel=0.5, kind='cello', attack=0.32, release=0.55, voices=3, bright=0.82, vib=0.8, gate=0.98)
    # sparse piano answers
    for b, mm, d in [(0, 67, 2), (2, 70, 2), (4, 69, 2), (6, 65, 2), (8, 63, 2), (10, 67, 2), (12, 62, 2), (14, 62, 2)]:
        m.add(t0 + b * beat, piano(mm, d * beat * 1.2, vel=0.42, bright=0.85), gain=0.155, pan=-0.1, wet=0.42)
    # falling high note
    m.add(t0 + 3 * bar + 2 * beat, celesta(74, 2.0, vel=0.28), gain=0.06, pan=0.2, wet=0.55)

    # ---- 7. 历史留名 (legacy) : full strings + horn + choir, G major, ends on G ----
    t0 = 6 * sec
    V7 = {'C': [48, 55, 60, 64], 'G': [43, 55, 59, 62, 67], 'Em7': [52, 55, 59, 62], 'G2': [43, 55, 62, 67, 74]}
    R7 = {'C': 36, 'G': 43, 'Em7': 40, 'G2': 43}
    ch7 = ['C', 'G', 'Em7', 'G2']
    pad_section(t0, ch7, V7, gain=0.105, vel=0.46)
    pad_section(t0, ch7, {k: [x + 12 for x in v[1:]] for k, v in V7.items()}, kind='violin', gain=0.06, vel=0.4)
    play_phrase(m, strings, D_PHRASE, t0, beat, gain=0.19, pan=-0.14, wet=0.46, vel=0.58,
                kind='violin', attack=0.18, release=0.55, voices=3, bright=0.86, gate=0.98)
    play_phrase(m, brass, T(D_PHRASE, -12), t0, beat, gain=0.155, pan=0.18, wet=0.48, vel=0.52,
                kind='horn', attack=0.09, release=0.34, gate=0.97)
    for i, v in enumerate(ch7):
        tb = t0 + i * bar
        m.add(tb, bass(R7[v], 3.7 * beat, vel=0.58), gain=0.19, pan=0.0, wet=0.24)
        for k, mm in enumerate(V7[v][:4]):
            m.add(tb, choir(mm + 12, 3.8 * beat, vel=0.4, vowel='ah', attack=0.7, release=1.2, voices=3, seed=700 + i * 4 + k),
                  gain=0.06, pan=-0.16 + 0.11 * k, wet=0.52)
        m.add(tb, drum_low(f0=52, dur=1.8, vel=0.44, decay=0.42, click=0.05), gain=0.07, pan=0.0, wet=0.5)
        arp_cycle(m, pluck, V7[v] + [x + 12 for x in V7[v][:2]], tb, beat, step=0.5, count=8, gain=0.085,
                  pan=0.2, wet=0.4, vel=0.46, dur_beats=1.6, direction='updown', kind='harp')
    m.add(t0 - 1.2, cym_swell(vel=0.3, dur=2.8), gain=0.08, pan=0.0, wet=0.55)
    # final sustained G with long tail that decays inside the 2s tail room
    tb_end = t0 + 3 * bar
    for mm in [43, 55, 62, 67, 71, 74]:
        m.add(tb_end, strings(mm, 4.0 * beat + 1.8, vel=0.4, kind='violin' if mm > 60 else 'cello',
                              attack=0.2, release=2.2, voices=2, bright=0.82), gain=0.085, pan=-0.2 + 0.08 * (mm % 5), wet=0.55)
    m.add(tb_end, celesta(86, 2.5, vel=0.3), gain=0.09, pan=0.1, wet=0.6)
    return m
