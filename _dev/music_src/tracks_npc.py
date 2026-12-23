# -*- coding: utf-8 -*-
"""Personal themes: mentor, rival, family, faction leaders, old teacher."""
from common import *


# ============================================================================
# 22. npc-boss 《引路人》  loop  24 bars @66 = 87.27s
# ============================================================================
def track_npc_boss():
    bpm = 66.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=501, ir='chamber', wet=0.3, rms=-19.4)
    # 4-bar motif in F: A C D | F D C | A G F | G A
    mot = [(0, 69, 2), (2, 72, 1), (3, 74, 1), (4, 77, 2), (6, 74, 1), (7, 72, 1),
           (8, 69, 2), (10, 67, 1), (11, 65, 1), (12, 67, 2), (14, 69, 2)]
    LH = {'F': [41, 48, 53], 'Dm7': [38, 45, 48, 52], 'Bb': [34, 41, 46], 'Gm': [43, 50, 55], 'C': [36, 43, 48]}
    prog = ['F', 'Dm7', 'Bb', 'F', 'F', 'Dm7', 'Bb', 'C'] + ['Bb', 'Dm7', 'Gm', 'C'] * 2 + ['F', 'Dm7', 'Bb', 'C']
    for i, v in enumerate(prog):
        tb = i * bar
        if i < 8:
            # sparse left hand: root + fifth, long
            m.add(tb, piano(LH[v][0], 2.0 * beat, vel=0.4), gain=0.14, pan=-0.12, wet=0.3)
            m.add(tb + 2 * beat, piano(LH[v][1], 1.6 * beat, vel=0.3), gain=0.09, pan=-0.1, wet=0.3)
        elif i < 16:
            # soft arpeggiated left hand
            seq = [LH[v][0], LH[v][1], LH[v][0] + 12, LH[v][1], LH[v][0] + 7, LH[v][1], LH[v][0] + 12, LH[v][1]]
            for j, mm in enumerate(seq):
                m.add(tb + j * 0.5 * beat, piano(mm, 0.8 * beat, vel=0.26), gain=0.06, pan=-0.14, wet=0.28)
        else:
            m.add(tb, piano(LH[v][0], 2.2 * beat, vel=0.34), gain=0.11, pan=-0.12, wet=0.3)
            m.add(tb + 2 * beat, piano(LH[v][2], 1.8 * beat, vel=0.26), gain=0.07, pan=-0.1, wet=0.3)
    # statements / variations
    for start, octave, gain, vel, human in ((0, 0, 0.2, 0.5, 0.008), (4, 0, 0.16, 0.44, 0.006),
                                            (8, 12, 0.17, 0.46, 0.01), (12, 0, 0.18, 0.5, 0.007),
                                            (16, 12, 0.13, 0.4, 0.009), (20, 0, 0.18, 0.46, 0.011)):
        notes = [(b, nm + octave, d) for b, nm, d in mot]
        play_phrase(m, piano, notes, start * bar, beat, gain=gain, pan=0.06, wet=0.3, vel=vel,
                    gate=1.06, human=human, vel_jitter=0.05)
    # gentle high answer in the middle
    play_phrase(m, piano, [(0, 81, 2), (2, 79, 1), (3, 77, 1), (4, 76, 2), (6, 72, 2)], 13 * bar, beat,
                gain=0.08, pan=0.2, wet=0.35, vel=0.36, gate=1.02, human=0.012)
    # last bar leave the tonic ringing
    m.add(22 * bar, piano(77, 3.5 * beat, vel=0.34), gain=0.11, pan=0.06, wet=0.34)
    m.add(23 * bar + 2 * beat, piano(84, 2.0 * beat, vel=0.26), gain=0.06, pan=0.14, wet=0.36)
    return m


# ============================================================================
# 23. npc-rival 《对头》  loop  28 bars @80 = 84.0s
# ============================================================================
def track_npc_rival():
    bpm = 80.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 28; dur = bars * bar
    m = Mix(dur, loop=True, seed=502, ir='plate', wet=0.3, rms=-18.8)
    # boss motif in F minor (A->Ab, D->Db), plus its inverted mirror in the low strings
    theme = [(0, 68, 2), (2, 72, 1), (3, 73, 1), (4, 77, 2), (6, 73, 1), (7, 72, 1),
             (8, 68, 2), (10, 67, 1), (11, 65, 1), (12, 67, 2), (14, 68, 2)]
    mirror = [(0, 77, 2), (2, 75, 1), (3, 73, 1), (4, 70, 2), (6, 73, 1), (7, 75, 1),
              (8, 77, 2), (10, 75, 1), (11, 73, 1), (12, 72, 2), (14, 70, 2)]
    PADV = {'Fm': [41, 48, 53, 56], 'Db': [37, 44, 49, 53], 'Bbm': [34, 41, 46, 49], 'C': [36, 43, 48, 52]}
    ROOT = {'Fm': 29, 'Db': 25, 'Bbm': 22, 'C': 24}
    prog = (['Fm', 'Fm', 'Db', 'C'] + ['Fm', 'Db', 'Bbm', 'C'] * 3 + ['Fm', 'Db', 'Bbm', 'C'] +
            ['Fm', 'Db', 'Bbm', 'C'] * 2 + ['Fm', 'Db', 'Bbm', 'C'] + ['Fm'])
    prog = prog[:28]
    for i, v in enumerate(prog):
        tb = i * bar
        pad_notes(m, strings, PADV[v], tb, bar + 0.15, gain=0.055, pan=0.0, wet=0.32, vel=0.34,
                  kind='cello', attack=0.4, release=0.4)
        m.add(tb, bass(ROOT[v] + 12, 2.0 * beat, vel=0.42), gain=0.14, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(ROOT[v] + 19, 1.4 * beat, vel=0.34), gain=0.1, pan=0.0, wet=0.2)
        # offbeat ticking
        for j, off in enumerate((0.5, 1.5, 2.5, 3.5)):
            m.add(tb + off * beat, woodblock(f0=1450, vel=0.18 if j % 2 else 0.24, dur=0.04, seed=5100 + i * 4 + j),
                  gain=0.028, pan=0.18 if j % 2 else -0.18, wet=0.2)
        if i >= 12:
            m.add(tb, drum_low(f0=52, dur=0.7, vel=0.3, decay=0.2, click=0.04, seed=5200 + i), gain=0.055, pan=0.0, wet=0.25)
    # melody statements
    play_phrase(m, piano, theme, 4 * bar, beat, gain=0.18, pan=0.06, wet=0.28, vel=0.46, gate=1.02, human=0.006)
    play_phrase(m, strings, [(b, nm - 12, d) for b, nm, d in theme], 12 * bar, beat, gain=0.12, pan=-0.12,
                wet=0.34, vel=0.4, kind='cello', attack=0.15, release=0.3, gate=1.0)
    play_phrase(m, piano, mirror, 12 * bar, beat, gain=0.07, pan=0.16, wet=0.32, vel=0.3, gate=1.02, human=0.009)
    play_phrase(m, piano, theme, 20 * bar, beat, gain=0.16, pan=0.06, wet=0.28, vel=0.44, gate=1.02, human=0.007)
    play_phrase(m, strings, [(b, nm - 12, d) for b, nm, d in mirror], 20 * bar, beat, gain=0.07, pan=0.14,
                wet=0.34, vel=0.32, kind='viola', attack=0.2, release=0.35, gate=1.0)
    # intro low fragments
    play_phrase(m, piano, [(0, 53, 2), (2, 56, 1), (3, 58, 1), (4, 53, 2), (6, 51, 2)], 0, beat,
                gain=0.09, pan=-0.14, wet=0.3, vel=0.36, gate=1.0)
    # unresolved close
    m.add(27 * bar, piano(65, 2.0 * beat, vel=0.3), gain=0.08, pan=0.12, wet=0.34)
    m.add(27 * bar + 2 * beat, piano(60, 1.6 * beat, vel=0.24), gain=0.06, pan=0.06, wet=0.34)
    return m


# ============================================================================
# 24. npc-family 《灯下》  loop  20 bars @72 = 66.67s
# ============================================================================
def track_npc_family():
    bpm = 72.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=503, ir='chamber', wet=0.24, rms=-19.8)
    theme = [(0, 67, 2), (2, 69, 1), (3, 72, 1), (4, 76, 2), (6, 74, 1), (7, 72, 1),
             (8, 69, 2), (10, 67, 1), (11, 64, 1), (12, 62, 2), (14, 67, 2)]
    PADV = {'C': [48, 55, 60, 64], 'Am7': [45, 52, 55, 59], 'F': [41, 48, 53, 57], 'G': [43, 50, 55, 59]}
    ROOT = {'C': 36, 'Am7': 33, 'F': 29, 'G': 31}
    prog = ['C', 'Am7', 'F', 'G'] * 5
    for i, v in enumerate(prog):
        tb = i * bar
        # piano broken chords
        seq = PADV[v]
        pattern = [0, 2, 3, 2, 1, 2, 0, 2]
        for j, idx in enumerate(pattern):
            m.add(tb + j * 0.5 * beat + (0.006 if j % 2 else 0), piano(seq[idx] + 12, 0.9 * beat, vel=0.24),
                  gain=0.055, pan=-0.12, wet=0.24)
        m.add(tb, bass(ROOT[v] + 12, 2.0 * beat, vel=0.36), gain=0.11, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(ROOT[v] + 19, 1.5 * beat, vel=0.28), gain=0.08, pan=0.0, wet=0.2)
        pad_notes(m, strings, PADV[v][1:3], tb, bar * 0.95, gain=0.035, pan=0.0, wet=0.28, vel=0.26,
                  kind='cello', attack=0.5, release=0.5)
    # intro: piano alone
    play_phrase(m, piano, theme, 0, beat, gain=0.13, pan=0.06, wet=0.26, vel=0.38, gate=1.04, human=0.01)
    # A: clarinet
    play_phrase(m, clarinet, theme, 4 * bar, beat, gain=0.16, pan=-0.06, wet=0.26, vel=0.4, attack=0.05, release=0.2, gate=0.97)
    play_phrase(m, clarinet, [(b, nm + 12, d) for b, nm, d in theme], 8 * bar, beat, gain=0.11, pan=-0.06,
                wet=0.26, vel=0.34, attack=0.05, release=0.2, gate=0.97)
    # B: viola
    play_phrase(m, strings, [(b, nm - 12, d) for b, nm, d in theme], 12 * bar, beat, gain=0.12, pan=0.12,
                wet=0.28, vel=0.36, kind='viola', attack=0.2, release=0.3, gate=0.99)
    play_phrase(m, clarinet, [(b, nm, d) for b, nm, d in theme], 12 * bar, beat, gain=0.1, pan=-0.1,
                wet=0.28, vel=0.32, attack=0.06, release=0.22, gate=0.97)
    # last phrase returns, piano and clarinet
    play_phrase(m, piano, theme, 16 * bar, beat, gain=0.12, pan=0.06, wet=0.26, vel=0.36, gate=1.04, human=0.012)
    play_phrase(m, clarinet, [(b, nm, d) for b, nm, d in theme], 16 * bar, beat, gain=0.1, pan=-0.08,
                wet=0.26, vel=0.32, attack=0.06, release=0.22, gate=0.97)
    # leave a soft high note, like a lamp left on
    m.add(19 * bar + 2 * beat, celesta(84, 2.0 * beat, vel=0.22), gain=0.035, pan=0.2, wet=0.4)
    return m


# ============================================================================
# 25. npc-faction 《派系领袖》  loop  28 bars @84 = 80.0s
# ============================================================================
def track_npc_faction():
    bpm = 84.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 28; dur = bars * bar
    m = Mix(dur, loop=True, seed=504, ir='hall', wet=0.3, rms=-18.5)
    # common motif in D minor, firm and political
    common = [(0, 62, 1.5), (1.5, 65, 0.5), (2, 67, 1), (3, 69, 1),
              (4, 72, 1.5), (5.5, 69, 0.5), (6, 67, 2),
              (8, 65, 1), (9, 67, 1), (10, 69, 1), (11, 70, 1),
              (12, 72, 2), (14, 69, 1), (15, 65, 1)]
    PADV = {'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62], 'F': [41, 48, 53, 57], 'Gm': [43, 50, 55, 58],
            'A': [45, 52, 57, 61]}
    ROOT = {'Dm': 38, 'Bb': 34, 'F': 29, 'Gm': 31, 'A': 33}
    prog = ['Dm', 'Bb', 'F', 'Gm'] * 7
    for i, v in enumerate(prog):
        tb = i * bar
        pad_notes(m, strings, PADV[v], tb, bar + 0.1, gain=0.045, pan=0.0, wet=0.3, vel=0.3,
                  kind='cello', attack=0.3, release=0.4)
        m.add(tb, bass(ROOT[v] + 12, 1.8 * beat, vel=0.42), gain=0.13, pan=0.0, wet=0.2)
        m.add(tb + 2 * beat, bass(ROOT[v] + 19, 1.4 * beat, vel=0.34), gain=0.09, pan=0.0, wet=0.2)
        # light pulse / frame drum
        if 4 <= i < 24:
            m.add(tb, hand_dum(vel=0.26, f0=70, dur=0.5, seed=5300 + i), gain=0.04, pan=0.0, wet=0.25)
            m.add(tb + 2 * beat, hand_dum(vel=0.2, f0=78, dur=0.4, seed=5310 + i), gain=0.03, pan=0.08, wet=0.25)
            for j, off in enumerate((0.5, 1.5, 2.5, 3.5)):
                m.add(tb + off * beat, shaker(vel=0.16, decay=0.04, seed=5320 + i * 4 + j), gain=0.022,
                      pan=0.2 if j % 2 else -0.2, wet=0.22)
        # pizz pulse
        if 8 <= i < 24:
            for j in range(8):
                m.add(tb + j * 0.5 * beat, pluck(PADV[v][0] - 12 + (0 if j % 4 else 7), 0.35 * beat, vel=0.3, kind='pizz'),
                      gain=0.045, pan=-0.16, wet=0.2)
    # intro fragment; five sections at bars 4,8,12,16,20; outro at 24
    play_phrase(m, piano, [(0, 50, 2), (2, 57, 2), (4, 62, 1), (5, 65, 1), (6, 62, 1), (7, 58, 1)], 0, beat,
                gain=0.1, pan=-0.1, wet=0.3, vel=0.34)
    # 1 violin
    play_phrase(m, strings, common, 4 * bar, beat, gain=0.16, pan=-0.1, wet=0.32, vel=0.46,
                kind='violin', attack=0.1, release=0.28, gate=0.98)
    # 2 clarinet
    play_phrase(m, clarinet, common, 8 * bar, beat, gain=0.16, pan=0.08, wet=0.3, vel=0.42,
                attack=0.05, release=0.22, gate=0.97)
    # 3 trumpet
    play_phrase(m, brass, common, 12 * bar, beat, gain=0.15, pan=-0.06, wet=0.34, vel=0.42,
                kind='trumpet', attack=0.05, release=0.24, gate=0.97)
    play_phrase(m, brass, [(b, nm - 12, d) for b, nm, d in common], 12 * bar, beat, gain=0.07, pan=0.12,
                wet=0.34, vel=0.32, kind='horn', attack=0.12, release=0.3, gate=0.97)
    # 4 piano
    play_phrase(m, piano, common, 16 * bar, beat, gain=0.17, pan=0.06, wet=0.3, vel=0.42, gate=1.03)
    # 5 erhu
    play_phrase(m, erhu, common, 20 * bar, beat, gain=0.15, pan=-0.08, wet=0.36, vel=0.4,
                attack=0.1, release=0.3, gate=0.98)
    # outro: full ensemble, unresolved loop
    play_phrase(m, strings, common, 24 * bar, beat, gain=0.13, pan=-0.1, wet=0.32, vel=0.4,
                kind='violin', attack=0.1, release=0.3, gate=0.98)
    play_phrase(m, brass, [(b, nm - 12, d) for b, nm, d in common], 24 * bar, beat, gain=0.07, pan=0.12,
                wet=0.34, vel=0.3, kind='horn', attack=0.14, release=0.34, gate=0.98)
    m.add(27 * bar, drum_low(f0=50, dur=1.4, vel=0.32, decay=0.35, click=0.03, seed=5400), gain=0.06, pan=0.0, wet=0.3)
    return m


# ============================================================================
# 26. npc-mentor 《老教员》  loop  20 bars @60 = 80.0s
# ============================================================================
def track_npc_mentor():
    bpm = 60.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=505, ir='chamber', wet=0.36, rms=-20.0)
    A = [(0, 65, 2), (2, 62, 1), (3, 63, 1), (4, 65, 1.5), (5.5, 67, 0.5), (6, 69, 1), (7, 70, 1),
         (8, 72, 2), (10, 70, 1), (11, 69, 1), (12, 67, 3)]
    B = [(0, 74, 2), (2, 72, 1), (3, 70, 1), (4, 69, 1), (5, 67, 1), (6, 65, 2),
         (8, 63, 1.5), (9.5, 65, 0.5), (10, 67, 1), (11, 69, 1), (12, 70, 3)]
    C = [(0, 62, 2), (2, 65, 1), (3, 63, 1), (4, 62, 1.5), (5.5, 60, 0.5), (6, 58, 2),
         (8, 60, 1), (9, 62, 1), (10, 63, 1), (11, 65, 1), (12, 67, 2), (14, 65, 2)]
    A2 = [(0, 65, 2), (2, 62, 1), (3, 63, 1), (4, 65, 1), (5, 67, 1), (6, 69, 1.5), (7.5, 70, 0.5),
          (8, 72, 3), (11, 70, 1), (12, 69, 1), (13, 67, 1), (14, 70, 2)]
    # solo clarinet, only room; breathe between phrases
    play_phrase(m, clarinet, A, 0, beat, gain=0.2, pan=0.04, wet=0.38, vel=0.46, attack=0.06, release=0.22,
                gate=0.97, human=0.012)
    play_phrase(m, clarinet, B, 4 * bar, beat, gain=0.19, pan=0.04, wet=0.38, vel=0.44, attack=0.06, release=0.22,
                gate=0.97, human=0.014)
    play_phrase(m, clarinet, A, 8 * bar, beat, gain=0.19, pan=0.02, wet=0.38, vel=0.44, attack=0.06, release=0.22,
                gate=0.97, human=0.012)
    # C: lower register, slightly slower feel via delayed entries
    play_phrase(m, clarinet, C, 12 * bar, beat, gain=0.19, pan=0.0, wet=0.4, vel=0.42, attack=0.07, release=0.25,
                gate=0.97, human=0.02)
    play_phrase(m, clarinet, A2, 16 * bar, beat, gain=0.2, pan=0.04, wet=0.38, vel=0.45, attack=0.06, release=0.22,
                gate=0.97, human=0.015)
    # last long Bb, like a thought unfinished
    m.add(18 * bar + 2 * beat, clarinet(70, 5.0 * beat, vel=0.38, attack=0.08, release=0.5), gain=0.17, pan=0.04, wet=0.42)
    return m