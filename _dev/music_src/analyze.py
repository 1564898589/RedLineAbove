# -*- coding: utf-8 -*-
"""Spectral / level sanity check against the two reference cues."""
import os, subprocess
import numpy as np
from scipy.io import wavfile
from render import REG, ORDER, WAV_DIR, REPO

REFS = [os.path.join(REPO, 'music', 'cold-water-event.mp3'), os.path.join(REPO, 'music', 'easter-egg.mp3')]


def load(path):
    if path.endswith('.mp3'):
        raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'])
        a = np.frombuffer(raw, dtype='<f4').reshape(-1, 2)
        return 44100, a
    sr, a = wavfile.read(path)
    a = a.astype(np.float32) / 32768.0
    if a.ndim == 1:
        a = np.stack([a, a], 1)
    return sr, a


def metrics(a, sr):
    x = a.mean(1).astype(np.float64)
    # skip edges
    x = x[int(0.5 * sr):-int(0.5 * sr)] if len(x) > sr else x
    n = 8192
    win = np.hanning(n)
    cents, his, airs = [], [], []
    step = max(1, (len(x) - n) // 12)
    for i in range(0, max(1, len(x) - n), step):
        seg = x[i:i + n] * win
        if len(seg) < n:
            break
        sp = np.abs(np.fft.rfft(seg)) + 1e-12
        f = np.fft.rfftfreq(n, 1.0 / sr)
        e = sp ** 2
        tot = e.sum()
        cents.append(float((f * e).sum() / tot))
        his.append(float(e[(f >= 2000) & (f < 8000)].sum() / tot))
        airs.append(float(e[f >= 8000].sum() / tot))
    # short-term rms
    w = int(sr * 1.0)
    rms = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)])
    return dict(cent=float(np.median(cents)), hi=float(np.median(his)), air=float(np.median(airs)),
                rms=float(np.sqrt(np.mean(x ** 2))), peak=float(np.max(np.abs(x))),
                rms_min=float(np.min(rms)), rms_max=float(np.max(rms)))


def main():
    print('%-12s %7s %7s %7s %7s %6s %6s %7s' % ('file', 'cent', 'hi', 'air', 'rms', 'rmsmin', 'rmsmax', 'peak'))
    for tid in ORDER:
        sr, a = load(os.path.join(WAV_DIR, tid + '.wav'))
        m = metrics(a, sr)
        print('%-12s %7.0f %6.1f%% %6.1f%% %7.3f %6.3f %6.3f %7.2f' % (
            tid, m['cent'], m['hi'] * 100, m['air'] * 100, m['rms'], m['rms_min'], m['rms_max'], m['peak']))


if __name__ == '__main__':
    main()