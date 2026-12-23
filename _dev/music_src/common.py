# -*- coding: utf-8 -*-
"""Shared musical data and scheduling helpers. Main motif 《山河序曲》 lives here;
all other cues are derived from it (transposition, mode shift, fragmentation)."""
from engine import *

# ---- canonical four phrases of 《山河序曲》 (G major, MIDI, G4 = 67) --------
# entries: (beat offset, midi, duration in beats), each phrase = 4 bars of 4/4
A_PHRASE = [(0, 74, 1.5), (1.5, 76, 0.5), (2, 79, 1.5), (3.5, 81, 0.5),
            (4, 83, 2.0), (6, 81, 1.0), (7, 79, 1.0),
            (8, 76, 1.5), (9.5, 74, 0.5), (10, 76, 1.0), (11, 71, 1.0),
            (12, 69, 2.0), (14, 71, 1.0), (15, 74, 1.0)]
B_PHRASE = [(0, 79, 1.5), (1.5, 81, 0.5), (2, 83, 1.5), (3.5, 86, 0.5),
            (4, 83, 2.0), (6, 81, 1.0), (7, 79, 1.0),
            (8, 76, 1.0), (9, 79, 1.0), (10, 74, 1.5), (11.5, 71, 0.5),
            (12, 69, 1.0), (13, 71, 1.0), (14, 67, 2.0)]
C_PHRASE = [(0, 71, 1.0), (1, 74, 1.0), (2, 76, 1.0), (3, 79, 1.0),
            (4, 81, 1.5), (5.5, 79, 0.5), (6, 76, 2.0),
            (8, 74, 1.0), (9, 76, 1.0), (10, 74, 1.0), (11, 71, 1.0),
            (12, 69, 1.5), (13.5, 71, 0.5), (14, 74, 2.0)]
D_PHRASE = [(0, 76, 1.0), (1, 79, 1.0), (2, 81, 1.0), (3, 83, 1.0),
            (4, 86, 1.5), (5.5, 83, 0.5), (6, 81, 2.0),
            (8, 79, 1.0), (9, 76, 1.0), (10, 74, 1.0), (11, 71, 1.0),
            (12, 69, 1.0), (13, 71, 1.0), (14, 67, 2.0)]

QUAL = {
    'maj': [0, 4, 7], 'min': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'min7': [0, 3, 7, 10],
    'dom7': [0, 4, 7, 10], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7], 'add9': [0, 4, 7, 14],
    'min9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], 'min6': [0, 3, 7, 9],
    'maj6': [0, 4, 7, 9], '5': [0, 7, 12], 'dim': [0, 3, 6], 'm7b5': [0, 3, 6, 10],
    'minadd9': [0, 3, 7, 14], 'sus4add9': [0, 5, 7, 14], 'maj7#11': [0, 4, 7, 11, 18],
}


def chord(root, quality, inv=0):
    ns = [root + i for i in QUAL[quality]]
    if inv:
        ns = ns[inv:] + [x + 12 for x in ns[:inv]]
    return ns


def T(ph, semis=0, stretch=1.0):
    return [(b * stretch, m + semis, d * stretch) for (b, m, d) in ph]


def scale_to_mode(ph, mapping):
    """Remap G-major note pitch classes through a dict {pc_in_G: pc_out} while keeping register."""
    out = []
    for b, m, d in ph:
        pc = m % 12
        rel = (m - 67) % 12
        shift = mapping.get(rel, 0)
        # move to nearest note with new pitch class
        nm = m + shift
        out.append((b, nm, d))
    return out


def play_phrase(mix, inst, notes, t0, beat, shift=0, gain=0.2, pan=0.0, wet=None,
                vel=0.65, gate=0.94, ring=0.0, human=0.0, vel_jitter=0.04, **kw):
    for (b, m, d) in notes:
        dur = max(0.06, d * beat * (gate if ring == 0 else ring))
        sig = inst(m + shift, max(0.08, dur), vel=vel * (1 + (mix.rng.normal(0, vel_jitter) if vel_jitter and human else 0)), **kw)
        mix.add(t0 + b * beat + (mix.rng.normal(0, human) if human else 0.0), sig,
                gain=gain, pan=pan, wet=wet)


def play_chord_seq(mix, inst, prog, t0, beat, bars_per_chord=1, shift=0, gain=0.12,
                   pan=0.0, wet=None, vel=0.5, gate=1.0, ring=0.0, notes=None, **kw):
    """prog: list of (root, quality) starting at t0, one entry per bars_per_chord bars."""
    for i, (root, q) in enumerate(prog):
        ch = chord(root, q) if notes is None else notes
        tb = i * bars_per_chord * 4 * beat
        for j, m in enumerate(ch):
            dur = max(0.08, bars_per_chord * 4 * beat * (gate if ring == 0 else ring))
            sig = inst(m + shift, dur, vel=vel, **kw)
            mix.add(t0 + tb, sig, gain=gain, pan=pan + (0.06 * ((j % 2) * 2 - 1)), wet=wet)


def arp_cycle(mix, inst, notes, t0, beat, step=0.5, count=8, gain=0.14, pan=0.0,
              wet=None, vel=0.5, dur_beats=1.2, ring=0.0, direction='updown', shift=0, **kw):
    seq = list(notes)
    if direction == 'updown' and len(seq) > 2:
        seq = seq + seq[-2:0:-1]
    for i in range(count):
        m = seq[i % len(seq)] + shift
        dur = max(0.08, dur_beats * beat * (1.0 if ring == 0 else ring))
        sig = inst(m, dur, vel=vel, **kw)
        mix.add(t0 + i * step * beat, sig, gain=gain, pan=pan, wet=wet)


def human_pad(mix, t0, beat, bars, chords, inst, shift=0, gain=0.08, pan=0.0, wet=None,
              vel=0.4, overlap=0.25, **kw):
    """Sustained chord bed; chords: list of (root, quality) per bar (or fewer, expanded)."""
    n = len(chords)
    for i, (root, q) in enumerate(chords):
        ns = chord(root, q)
        d = bars / max(1, n) * 4 * beat + overlap
        t = t0 + i * (d - overlap)
        for j, m in enumerate(ns):
            mix.add(t, inst(m + shift, d, vel=vel, **kw), gain=gain / max(1, len(ns) ** 0.3),
                    pan=pan + 0.12 * ((j % 2) * 2 - 1), wet=wet)


def bass_line(mix, t0, beat, bars, pattern, inst=bass, gain=0.2, pan=0.0, wet=None,
              vel=0.65, kind='upright', **kw):
    """pattern: list of (root_midi, [beat offsets], dur_beats) applied per bar across bars;
    alternatively pass list of (root, quality) progression via pattern=[(root,[offsets],dur), ...] cycling."""
    for b in range(bars):
        tb = t0 + b * 4 * beat
        root, offs, dur = pattern[b % len(pattern)]
        for ob in offs:
            mix.add(tb + ob * beat, inst(root, dur * beat, vel=vel, kind=kind, **kw),
                    gain=gain, pan=pan, wet=wet)


def pad_notes(mix, inst, notes, t, dur, gain=0.1, pan=0.0, wet=None, vel=0.4, spread=0.12, **kw):
    for j, m in enumerate(notes):
        mix.add(t, inst(m, dur, vel=vel, **kw), gain=gain, pan=pan + spread * ((j % 2) * 2 - 1), wet=wet)


def to_minor_g(notes):
    """Map a G-major phrase into G natural minor (B->Bb, E->Eb, F#->F)."""
    out = []
    for b, m, d in notes:
        rel = (m - 67) % 12
        s = -1 if rel in (4, 9, 11) else 0
        out.append((b, m + s, d))
    return out


def chord_dur(beat, beats):
    return beats * beat
