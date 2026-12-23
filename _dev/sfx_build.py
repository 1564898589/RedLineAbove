# -*- coding: utf-8 -*-
"""从 CC0 真实录音素材（SFX Kit by Wyzowl，经 @fastmotion/sfx 包分发）拼装游戏骰子/扑克音效。

源素材目录由 HX_SFX_SRC 指定（默认临时下载目录）；产物写入 assets/sfx/*.mp3。
仅使用真实采样的切片、叠放、变调与包络，不含任何振荡器合成噪声。
"""
import os, subprocess, sys, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..'))
SRC = os.environ.get('HX_SFX_SRC') or r'C:\Users\syy\AppData\Local\Temp\sfxdl\package\sounds'
OUT = os.path.join(REPO, 'assets', 'sfx')
SR = 44100
rng = np.random.default_rng(20261223)
_cache = {}


def load(rel):
    if rel in _cache:
        return _cache[rel]
    p = os.path.join(SRC, rel)
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'])
    a = np.frombuffer(raw, dtype=np.float32).astype(np.float64).copy()
    _cache[rel] = a
    return a


def trim(a, dur=None, thr=0.012):
    nz = np.where(np.abs(a) > thr)[0]
    if len(nz):
        a = a[max(0, nz[0] - 20): nz[-1] + 40]
    if dur is not None:
        a = a[: int(dur * SR)]
    return a.copy()


def fade(a, fin=0.004, fout=0.02):
    a = a.copy()
    n = len(a)
    ni = min(n, int(fin * SR)); no = min(n, int(fout * SR))
    if ni > 1:
        a[:ni] *= np.linspace(0, 1, ni)
    if no > 1:
        a[-no:] *= np.linspace(1, 0, no)
    return a


def pitch(a, ratio):
    """仅重采样变调（不合成新声音）。"""
    if abs(ratio - 1.0) < 1e-3:
        return a.copy()
    n = int(round(len(a) / ratio))
    x = np.linspace(0, len(a) - 1, n)
    return np.interp(x, np.arange(len(a)), a).astype(np.float64)


def norm(a, peak=0.85):
    m = float(np.max(np.abs(a))) if len(a) else 0.0
    if m > 1e-9:
        a = a * (peak / m)
    return a


def mix_into(buf, clip, t, gain=1.0):
    i = int(round(t * SR))
    if i < 0:
        clip = clip[-i:]; i = 0
    n = min(len(clip), len(buf) - i)
    if n > 0:
        buf[i:i + n] += clip[:n] * gain


def out(name, a, peak=0.85):
    os.makedirs(OUT, exist_ok=True)
    a = norm(fade(a), peak)
    pcm = (np.clip(a, -1, 1) * 32767).astype(np.int16)
    tmp = os.path.join(tempfile.gettempdir(), name + '.wav')
    import wave
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    mp3 = os.path.join(OUT, name + '.mp3')
    subprocess.check_call(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', '96k',
                           '-ar', str(SR), '-ac', '1', mp3])
    os.remove(tmp)
    print('%-24s %.2fs %5d bytes peak %.2f' % (name, len(a) / SR, os.path.getsize(mp3), float(np.max(np.abs(a)))))
    return mp3


# ---------------- 骰子 ----------------
TOUCH_POOL = ['foley/foley-plastic-touch.flac', 'foley/foley-wood-touch.flac',
              'impacts/impact-light-hard.flac', 'impacts/impact-light-firm.flac',
              'foley/foley-card-touch.flac']


def make_dice_roll(total, out_name, seed):
    r = np.random.default_rng(seed)
    buf = np.zeros(int((total + 0.25) * SR))
    t = 0.0
    i = 0
    while t < total * 0.86:
        src = TOUCH_POOL[int(r.integers(0, len(TOUCH_POOL)))]
        clip = trim(load(src), dur=0.16 + 0.08 * r.random())
        ratio = 0.72 + 0.55 * r.random() + (0.12 if 'wood' in src else 0.0)
        clip = fade(pitch(clip, ratio), 0.002, 0.02)
        prog = t / total
        gain = (0.42 + 0.4 * r.random()) * (1.0 - 0.35 * prog)
        mix_into(buf, clip, t, gain)
        if i % 3 == 1:
            sl = fade(pitch(trim(load('foley/foley-plastic-slide.flac'), dur=0.12), 0.9 + 0.5 * r.random()), 0.004, 0.03)
            mix_into(buf, sl, max(0.0, t - 0.03), 0.22 * (1 - 0.3 * prog))
        step = max(0.036, (0.052 + 0.06 * r.random()) * (0.65 + 0.85 * prog))
        t += step
        i += 1
    out(out_name, buf, peak=0.8)


def make_dice_land(out_name, seed):
    r = np.random.default_rng(seed)
    buf = np.zeros(int(0.55 * SR))
    thud = fade(pitch(trim(load('impacts/impact-medium-soft.flac')), 0.82 + 0.12 * r.random()), 0.002, 0.06)
    mix_into(buf, thud, 0.0, 0.9)
    clack = fade(pitch(trim(load('foley/foley-wood-touch.flac')), 1.0 + 0.16 * r.random()), 0.001, 0.03)
    mix_into(buf, clack, 0.004, 0.75)
    clack2 = fade(pitch(trim(load('foley/foley-plastic-touch.flac')), 0.85 + 0.2 * r.random()), 0.001, 0.02)
    mix_into(buf, clack2, 0.072 + 0.03 * r.random(), 0.34)
    out(out_name, buf, peak=0.82)


def make_win_big(out_name):
    a = trim(load('notifications/notification-success-fanfare.flac'))
    b = trim(load('notifications/notification-success-chime.flac'))
    buf = np.zeros(int(max(len(a) / SR, 0.12 + len(b) / SR) * SR) + 2000)
    mix_into(buf, fade(a, 0.002, 0.05), 0.0, 0.85)
    mix_into(buf, fade(pitch(b, 1.06), 0.004, 0.12), 0.12, 0.55)
    out(out_name, buf, peak=0.8)


def make_fail_big(out_name):
    a = trim(load('notifications/notification-failure-low.flac'))
    b = trim(load('notifications/notification-failure-deflate.flac'))
    buf = np.zeros(int((0.10 + len(b) / SR) * SR) + 2000)
    mix_into(buf, fade(a, 0.002, 0.08), 0.0, 0.85)
    mix_into(buf, fade(pitch(b, 0.9), 0.004, 0.1), 0.1, 0.5)
    out(out_name, buf, peak=0.78)


# ---------------- 扑克 ----------------
def make_poker_shuffle(out_name, seed):
    r = np.random.default_rng(seed)
    buf = np.zeros(int(0.62 * SR))
    slide = trim(load('foley/foley-card-slide.flac'), dur=0.22)
    touch = trim(load('foley/foley-card-touch.flac'))
    for i in range(11):
        t = i * 0.032 + r.random() * 0.01
        c = fade(pitch(slide, 0.9 + 0.35 * r.random()), 0.004, 0.04)
        mix_into(buf, c, t, 0.55 + 0.25 * r.random())
        if i % 2 == 0:
            mix_into(buf, fade(pitch(touch, 0.85 + 0.3 * r.random()), 0.001, 0.02), t + 0.008, 0.5)
    out(out_name, buf, peak=0.72)


def make_poker_deal(out_name, seed):
    r = np.random.default_rng(seed)
    slide = trim(load('foley/foley-card-slide.flac'), dur=0.19)
    buf = np.zeros(int(0.78 * SR))
    for i in range(4):
        c = fade(pitch(slide, 0.92 + 0.22 * r.random()), 0.003, 0.05)
        mix_into(buf, c, i * 0.115 + r.random() * 0.012, 0.85 - 0.05 * i)
    out(out_name, buf, peak=0.75)


def make_poker_chip(out_name, seed):
    r = np.random.default_rng(seed)
    a = trim(load('money/money-coin-drop.flac'), dur=0.32)
    b = trim(load('money/money-coin-stack.flac'), dur=0.28)
    buf = np.zeros(int(0.55 * SR))
    mix_into(buf, fade(pitch(a, 1.15 + 0.12 * r.random()), 0.001, 0.06), 0.0, 0.85)
    mix_into(buf, fade(pitch(b, 1.2), 0.001, 0.06), 0.085, 0.6)
    out(out_name, buf, peak=0.72)


def make_poker_flip(out_name):
    a = fade(pitch(trim(load('foley/foley-card-touch.flac')), 1.12), 0.001, 0.02)
    b = fade(pitch(trim(load('foley/foley-card-slide.flac'), dur=0.12), 1.28), 0.002, 0.04)
    buf = np.zeros(int(0.24 * SR))
    mix_into(buf, a, 0.0, 0.8)
    mix_into(buf, b, 0.02, 0.7)
    out(out_name, buf, peak=0.7)


def make_poker_fold(out_name):
    a = fade(pitch(trim(load('foley/foley-card-slide.flac'), dur=0.24), 0.78), 0.004, 0.06)
    b = fade(pitch(trim(load('foley/foley-paper-slide.flac'), dur=0.18), 0.9), 0.004, 0.05)
    buf = np.zeros(int(0.34 * SR))
    mix_into(buf, a, 0.0, 0.85)
    mix_into(buf, b, 0.03, 0.4)
    out(out_name, buf, peak=0.7)


def make_poker_allin(out_name):
    a = trim(load('money/money-coins-pour.flac'), dur=1.05)
    out(out_name, a, peak=0.75)


def make_poker_show(out_name):
    a = trim(load('notifications/notification-success-pluck.flac')) if os.path.exists(os.path.join(SRC, 'notifications/notification-success-pluck.flac')) else trim(load('notifications/notification-success-clear.flac'))
    b = trim(load('appear-and-vanish/appear-flip-quick.flac'))
    buf = np.zeros(int(max(0.45, len(a) / SR) * SR) + 2000)
    mix_into(buf, fade(b, 0.001, 0.03), 0.0, 0.55)
    mix_into(buf, fade(a, 0.002, 0.08), 0.07, 0.8)
    out(out_name, buf, peak=0.72)


def main():
    for i in range(1, 4):
        make_dice_roll(1.50 if i != 2 else 1.40, 'die-roll-%d' % i, 100 + i)
    for i in range(1, 3):
        make_dice_roll(0.84, 'die-roll-short-%d' % i, 200 + i)
    for i in range(1, 3):
        make_dice_land('die-land-%d' % i, 300 + i)
    out('dice-win-1', trim(load('notifications/notification-success-warm.flac')), peak=0.72)
    make_win_big('dice-win-big-1')
    out('dice-fail-1', trim(load('notifications/notification-failure-low.flac')), peak=0.72)
    make_fail_big('dice-fail-big-1')
    make_poker_shuffle('poker-shuffle-1', 401)
    make_poker_deal('poker-deal-1', 402)
    make_poker_flip('poker-flip-1')
    make_poker_chip('poker-chip-1', 403)
    make_poker_fold('poker-fold-1')
    make_poker_allin('poker-allin-1')
    out('poker-win-1', trim(load('notifications/notification-success-warm.flac')), peak=0.72)
    out('poker-lose-1', trim(load('notifications/notification-failure-low.flac')), peak=0.72)
    make_poker_show('poker-show-1')
    print('DONE', len(os.listdir(OUT)), 'files')


if __name__ == '__main__':
    main()
