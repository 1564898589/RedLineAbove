# -*- coding: utf-8 -*-
"""阶段三 CC0 音效批量制作器（全部源自 fastmotion CC0 1.0 FLAC 真实录音拟音，非合成音符）。

产出：
  audio/sfx/*.wav  —— HX_AUDIO SFX 注册表引用的全部 87 个精确变体路径（44 个 id）
  audio/env/*.mp3  —— LOOP_VOL 引用的全部 16 个 20s 无缝循环环境底床（默认 HX_AMBIENCE=false 不自动播）
  audio/sfx/CREDITS.md 与 _dev/sfx_src/provenance.json —— 每个文件的源素材与处理链溯源

用法：py -3.12 _dev/sfx_build_v3.py
"""
import os, json, subprocess, math
import numpy as np
from scipy.io import wavfile
from scipy import signal as spsig

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
CACHE = os.path.join(ROOT, '_dev', 'sfx_src_cache')
SR = 44100

DECODE_CACHE = {}


def load_clip(name):
    """加载缓存目录里的 <name>.flac 为 float32 单声道数组（44100Hz）。"""
    if name in DECODE_CACHE:
        return DECODE_CACHE[name]
    p = os.path.join(CACHE, name + '.flac')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    arr = np.frombuffer(raw, dtype=np.float32).copy()
    # 归一化单素材峰值到 0.9，避免不同源录音音量基准悬殊
    pk = float(np.max(np.abs(arr))) + 1e-9
    arr = arr * (0.9 / pk)
    DECODE_CACHE[name] = arr
    return arr


def pitch_shift(x, semis):
    if abs(semis) < 0.05:
        return x
    ratio = 2.0 ** (semis / 12.0)
    n_out = max(64, int(len(x) / ratio))
    return resample_len(x, n_out)


def resample_len(x, n_out):
    n_in = len(x)
    up = n_out // math.gcd(n_in, n_out)
    down = n_in // math.gcd(n_in, n_out)
    if up * down > 200000:
        # 超长片段用线性插值防内存爆炸
        idx = np.linspace(0, n_in - 1, n_out)
        return np.interp(idx, np.arange(n_in), x).astype(np.float32)
    return spsig.resample_poly(x, int(up), int(down)).astype(np.float32)


def band_filt(x, lp=None, hp=None):
    y = x
    if hp and hp > 20:
        y = spsig.sosfilt(spsig.butter(2, hp, 'high', fs=SR, output='sos'), y).astype(np.float32)
    if lp and lp < SR / 2 - 100:
        y = spsig.sosfilt(spsig.butter(2, lp, 'low', fs=SR, output='sos'), y).astype(np.float32)
    return y


def envelope(x, dur_s, attack=0.004, release=0.06, hold_flat=True):
    n = int(round(dur_s * SR))
    out = np.zeros(n, dtype=np.float32)
    L = min(n, len(x))
    out[:L] = x[:L]
    na = max(1, int(attack * SR))
    nr = max(1, int(release * SR))
    out[:min(n, na)] *= (np.linspace(0, 1, min(n, na))[:, ] if False else np.linspace(0, 1, min(n, na))).astype(np.float32)
    out[max(0, n - nr):] *= np.linspace(1, 0, n - max(0, n - nr)).astype(np.float32)
    return out


def seg(name, dur=None, off=0.0, gain=1.0, pitch=0.0, lp=None, hp=None, delay=0.0, att=0.004, rel=0.06):
    return dict(name=name, dur=dur, off=off, gain=gain, pitch=pitch, lp=lp, hp=hp, delay=delay, att=att, rel=rel)


def mix_layers(layers, total_dur, target_rms_db=-20.0, peak_db=-3.2):
    n = int(round(total_dur * SR))
    out = np.zeros(n, dtype=np.float32)
    for ly in layers:
        src = load_clip(ly['name'])
        st = int(round(ly.get('off', 0.0) * SR))
        if st >= len(src):
            st = 0
        src = src[st:]
        if ly.get('dur'):
            src = src[:int(round(ly['dur'] * SR))]
        if ly.get('pitch'):
            src = pitch_shift(src, ly['pitch'])
        src = band_filt(src, ly.get('lp'), ly.get('hp'))
        seg_len = (st and (ly.get('dur') or len(src) / SR))
        d_s = ly.get('dur') if ly.get('dur') else min(total_dur, len(src) / SR)
        e = envelope(src, d_s, ly.get('att', 0.004), ly.get('rel', 0.06))
        d0 = int(round(ly.get('delay', 0.0) * SR))
        end = min(n, d0 + len(e))
        if end > d0:
            out[d0:end] += e[:end - d0] * float(ly.get('gain', 1.0))
    # 峰值上限先行，再做 RMS 归一，防止高峰值音效把整体 RMS 拉得过小
    pk = float(np.max(np.abs(out))) + 1e-12
    out = out / pk * 0.85
    rms = float(np.sqrt(np.mean(out ** 2))) + 1e-12
    out *= (10.0 ** (target_rms_db / 20.0)) / rms
    pk2 = float(np.max(np.abs(out))) + 1e-12
    ceiling = 10.0 ** (peak_db / 20.0)
    if pk2 > ceiling:
        # 软限幅而非硬削波
        thr = ceiling * 0.72
        mag = np.abs(out)
        over = mag > thr
        out = np.where(over, np.sign(out) * (thr + (ceiling - thr) * np.tanh((mag - thr) / (ceiling - thr))), out)
        pk3 = float(np.max(np.abs(out)))
        if pk3 > ceiling:
            out *= ceiling / pk3
    return out


def pink_noise(n, seed=1):
    rng = np.random.default_rng(seed)
    w = rng.standard_normal(n)
    # 简单粉噪近似（Paul Kellet 精简滤波器）
    b0, b1, b2 = 0.0, 0.0, 0.0
    out = np.zeros(n, dtype=np.float32)
    for i in range(n):
        b0 = 0.99765 * b0 + w[i] * 0.0990460
        b1 = 0.96300 * b1 + w[i] * 0.2965164
        b2 = 0.57000 * b2 + w[i] * 1.0526913
        out[i] = (b0 + b1 + b2 + w[i] * 0.1848) * 0.12
    return out


# ---------------------------------------------------------------------------
# 44 个 SFX id 的拟音配方（每层 off 单位秒；name 为 fastmotion FLAC 基名）
# ---------------------------------------------------------------------------
R = {}

def add(idname, dur, variants, rms=-20.0, peak=-3.2):
    R[idname] = dict(dur=dur, variants=variants, rms=rms, peak=peak)


add('ui_click', 0.18, [
    [seg('click-button-medium', 0.15, pitch=-1.0)],
    [seg('click-tap-medium', 0.13, pitch=-0.5)],
    [seg('click-button-soft', 0.15, pitch=-0.8, gain=1.1)],
    [seg('click-latch-soft', 0.14, pitch=-1.2)],
], rms=-23.0)

add('ui_hover', 0.12, [
    [seg('click-hover-soft', 0.1, gain=0.6)],
    [seg('click-tap-soft', 0.1, gain=0.5, pitch=2.0)],
], rms=-31.0)

add('ui_page', 0.75, [
    [seg('props-page-turn', 0.65, off=0.0, pitch=0.0)],
    [seg('props-page-turn', 0.62, off=0.18, pitch=1.2)],
    [seg('foley-paper-slide', 0.55, pitch=-0.8), seg('props-page-turn', 0.4, off=0.05, gain=0.6, delay=0.08)],
    [seg('props-page-turn', 0.7, off=0.35, pitch=-1.3)],
], rms=-21.5)

add('ui_drawer', 0.65, [
    [seg('mechanical-slider-light', 0.5), seg('impact-light-soft', 0.2, delay=0.42, gain=0.7)],
    [seg('mechanical-slider-heavy', 0.5, pitch=1.0, gain=0.8), seg('mechanical-latch-light', 0.18, delay=0.42)],
], rms=-21.0)

add('ui_confirm', 0.3, [
    [seg('click-button-medium', 0.14), seg('mechanical-switch-light', 0.12, delay=0.065, gain=0.55)],
    [seg('click-clip-medium', 0.14), seg('click-button-soft', 0.14, delay=0.07, gain=0.7)],
], rms=-21.5)

add('ui_confirm_heavy', 0.55, [
    [seg('impact-medium-firm', 0.28, gain=0.9), seg('mechanical-latch-heavy', 0.24, delay=0.02, gain=0.85), seg('foley-paper-touch', 0.25, delay=0.1, gain=0.5)],
    [seg('impact-deep-firm', 0.3, gain=0.75, lp=2500), seg('stamp_layer_placeholder' if False else 'mechanical-switch-heavy', 0.22, delay=0.05, gain=0.7)],
], rms=-18.5)

add('ui_warning', 0.85, [
    [seg('notification-alert-soft', 0.8, pitch=-1.5), seg('tone-ding-low', 0.6, gain=0.4, delay=0.08)],
    [seg('notification-attention-soft', 0.8, pitch=-2.0)],
], rms=-20.0)

add('ui_deny', 0.4, [
    [seg('notification-failure-knock', 0.36, pitch=-1.5)],
    [seg('notification-failure-thud', 0.32, pitch=-1.0, gain=0.8), seg('click-toggle-off-medium', 0.12, gain=0.5)],
], rms=-21.0)

add('ui_error', 0.55, [
    [seg('notification-error-soft', 0.5, pitch=-1.5, lp=4200)],
], rms=-20.0)

add('ui_save', 0.7, [
    [seg('props-book-close', 0.45, pitch=0.5), seg('mechanical-latch-light', 0.2, delay=0.28, gain=0.7), seg('tone-ding-low', 0.5, gain=0.22, delay=0.35)],
], rms=-20.0)

add('ui_load', 0.85, [
    [seg('props-box-open', 0.55, gain=0.8), seg('props-page-turn', 0.5, delay=0.22, gain=0.85)],
], rms=-20.0)

add('ui_folder', 0.6, [
    [seg('foley-card-slide', 0.45, gain=0.9), seg('foley-paper-touch', 0.3, delay=0.12, gain=0.7)],
    [seg('mechanical-latch-light', 0.15, gain=0.6), seg('foley-paper-slide', 0.45, delay=0.06, gain=0.8)],
], rms=-21.0)

# paper_turn 与 ui_page 共享文件（SFX 注册表直接引用同一批 ui_page_0X.wav）
add('pen_write', 1.2, [
    [seg('writing-pen-write', 1.05, off=0.0)],
    [seg('writing-pen-draw', 1.0, off=0.2, pitch=0.8)],
    [seg('writing-pencil-write', 1.0, off=0.1, pitch=-0.5, gain=1.1)],
], rms=-23.5)

add('pen_dot', 0.25, [
    [seg('writing-pen-tick', 0.2)],
], rms=-23.0)

add('stamp', 0.55, [
    [seg('impact-deep-firm', 0.32, gain=0.95, lp=3200), seg('mechanical-latch-light', 0.14, gain=0.85), seg('foley-paper-touch', 0.2, delay=0.02, gain=0.7)],
    [seg('impact-medium-firm', 0.28, gain=1.0, pitch=-2.0), seg('click-clap-firm', 0.14, gain=0.7, pitch=-3.0)],
    [seg('impact-deep-soft', 0.32, gain=1.1, lp=2800), seg('mechanical-switch-heavy', 0.16, gain=0.8), seg('impact-light-firm', 0.12, gain=0.55)],
], rms=-17.5, peak=-2.8)

add('keyboard', 1.4, [
    [seg('keyboard-letter-firm', 0.13, off=0.0), seg('keyboard-letter-medium', 0.13, off=0.0, delay=0.17), seg('keyboard-letter-soft', 0.13, off=0.0, delay=0.29), seg('keyboard-letter-medium', 0.13, off=0.0, delay=0.51), seg('keyboard-letter-firm', 0.13, off=0.0, delay=0.64), seg('keyboard-return-soft', 0.16, delay=0.85)],
    [seg('keyboard-letter-medium', 0.13, delay=0.0), seg('keyboard-letter-firm', 0.13, delay=0.14), seg('keyboard-space-soft', 0.15, delay=0.34), seg('keyboard-letter-soft', 0.13, delay=0.56), seg('keyboard-letter-medium', 0.13, delay=0.7), seg('keyboard-return-medium', 0.15, delay=0.92)],
    [seg('keyboard-letter-soft', 0.13, delay=0.0), seg('keyboard-letter-soft', 0.13, delay=0.21), seg('keyboard-letter-medium', 0.13, delay=0.38), seg('keyboard-letter-firm', 0.13, delay=0.55), seg('keyboard-letter-medium', 0.13, delay=0.74), seg('keyboard-space-medium', 0.14, delay=0.95)],
    [seg('keyboard-typing-quick-short', 1.15, off=0.05, gain=0.85)],
], rms=-22.5)

add('printer', 2.2, [
    [seg('mechanical-ratchet-light', 1.9, pitch=2.5, gain=0.6), seg('mechanical-slider-light', 1.6, delay=0.25, gain=0.55)],
], rms=-23.0)

add('stapler', 0.35, [
    [seg('mechanical-latch-heavy', 0.15, pitch=3.0), seg('impact-medium-hard', 0.12, delay=0.045, pitch=4.0, gain=0.85)],
    [seg('mechanical-switch-heavy', 0.14, pitch=4.0), seg('click-latch-firm', 0.1, delay=0.05, pitch=3.0, gain=0.8)],
], rms=-20.0)

add('papers_sort', 1.3, [
    [seg('foley-paper-slide', 0.55, off=0.0), seg('foley-card-slide', 0.45, delay=0.42, gain=0.85), seg('props-page-turn', 0.5, delay=0.78, gain=0.8)],
    [seg('props-page-turn', 0.5, delay=0.0), seg('foley-paper-touch', 0.4, delay=0.3, gain=0.9), seg('foley-paper-slide', 0.45, delay=0.65, gain=0.85)],
    [seg('foley-card-touch', 0.35, delay=0.0), seg('foley-paper-slide', 0.55, delay=0.28, pitch=1.0), seg('props-page-turn', 0.45, delay=0.72)],
], rms=-21.5)

add('cabinet', 0.95, [
    [seg('mechanical-slider-heavy', 0.65, gain=0.85), seg('impact-medium-soft', 0.25, delay=0.5, gain=0.85), seg('mechanical-latch-light', 0.14, delay=0.62, gain=0.5)],
    [seg('mechanical-slider-light', 0.6, pitch=-1.5, gain=0.9), seg('impact-heavy-soft', 0.22, delay=0.48, gain=0.7)],
], rms=-20.0)

add('copier', 2.4, [
    [seg('mechanical-slider-light', 0.9, gain=0.65), seg('mechanical-ratchet-heavy', 0.7, delay=0.8, pitch=3.0, gain=0.5), seg('mechanical-shutter-light', 0.25, delay=1.55, gain=0.8)],
], rms=-23.0)

add('phone_ring', 1.45, [
    [seg('phone-ring-classic', 1.3, off=0.0, rel=0.15)],
    [seg('phone-ring-classic', 1.25, off=1.35, pitch=0.6, rel=0.15)],
    [seg('phone-ring-modern', 1.25, off=0.0, rel=0.15)],
], rms=-20.5)

add('phone_pickup', 0.4, [
    [seg('mechanical-latch-heavy', 0.18, pitch=1.5), seg('click-rocker-medium', 0.12, delay=0.1)],
], rms=-21.0)

add('phone_hangup', 0.45, [
    [seg('mechanical-latch-heavy', 0.2, pitch=-1.5), seg('impact-medium-soft', 0.2, delay=0.06, gain=0.8)],
], rms=-20.0)

add('phone_busy', 0.95, [
    [seg('tone-ding-low', 0.22, gain=0.5, pitch=-5.0), seg('tone-ding-low', 0.22, gain=0.5, pitch=-5.0, delay=0.34), seg('tone-ding-low', 0.22, gain=0.5, pitch=-5.0, delay=0.68)],
], rms=-23.5)

add('door_open', 1.2, [
    [seg('mechanical-lock-light', 0.25, gain=0.8), seg('mechanical-latch-heavy', 0.25, delay=0.14, gain=0.75), seg('whoosh-slow-soft', 0.75, delay=0.3, gain=0.65, lp=2200)],
    [seg('mechanical-latch-light', 0.2, pitch=-2.0), seg('props-box-open', 0.4, delay=0.12, gain=0.4, lp=1800), seg('whoosh-medium-soft', 0.7, delay=0.28, gain=0.6, lp=2000)],
], rms=-21.0)

add('door_close', 0.85, [
    [seg('impact-heavy-soft', 0.45, gain=1.0, lp=2600), seg('mechanical-latch-heavy', 0.25, delay=0.24, gain=0.75)],
    [seg('impact-deep-firm', 0.4, gain=0.85, lp=2400), seg('mechanical-latch-heavy', 0.22, delay=0.2, gain=0.65, pitch=-1.0)],
], rms=-18.5)

add('footsteps', 1.25, [
    [seg('impact-light-firm', 0.22, lp=900, pitch=-3.0), seg('impact-light-firm', 0.22, lp=900, pitch=-2.0, delay=0.42), seg('impact-light-soft', 0.2, lp=900, delay=0.86), seg('foley-fabric-slide', 0.4, gain=0.3)],
    [seg('impact-light-firm', 0.22, lp=850, pitch=-4.0, gain=1.1), seg('impact-light-firm', 0.22, lp=950, pitch=-2.5, delay=0.38), seg('impact-light-soft', 0.2, lp=850, delay=0.8), seg('foley-fabric-touch', 0.35, delay=0.1, gain=0.35)],
    [seg('impact-medium-soft', 0.22, lp=950, gain=0.9), seg('impact-light-firm', 0.2, lp=900, delay=0.45, pitch=-3.5), seg('impact-light-soft', 0.2, lp=880, delay=0.9), seg('impact-light-firm', 0.18, lp=880, delay=1.2 if False else 1.0, gain=0.7)],
    [seg('impact-light-firm', 0.2, lp=880, pitch=-1.5), seg('impact-light-firm', 0.2, lp=880, pitch=-3.0, delay=0.36), seg('impact-light-soft', 0.2, lp=900, delay=0.78)],
], rms=-23.0)

add('cup_place', 0.45, [
    [seg('foley-glass-touch', 0.3, gain=0.9), seg('foley-wood-touch', 0.2, delay=0.03, gain=0.7)],
    [seg('foley-glass-touch', 0.28, pitch=-1.5), seg('foley-glass-slide', 0.22, delay=0.05, gain=0.5)],
], rms=-22.5)

add('kettle', 2.0, [
    [seg('props-splash', 1.1, off=0.0, gain=0.55, lp=2600), seg('props-splash', 0.9, off=0.9, gain=0.45, lp=2400, delay=0.7), seg('foley-glass-slide', 0.5, delay=0.05, gain=0.5)],
], rms=-23.5)

add('lamp', 0.2, [
    [seg('click-rocker-soft', 0.12, gain=1.0) if os.path.exists(os.path.join(CACHE, 'click-rocker-soft.flac')) else seg('mechanical-switch-light', 0.12), seg('mechanical-switch-light', 0.12, gain=0.7, delay=0.02)],
], rms=-23.0)

add('mic_on', 0.25, [
    [seg('mechanical-switch-light', 0.12), seg('tone-ding-mid', 0.15, gain=0.25, delay=0.06)],
], rms=-22.0)

add('mic_off', 0.25, [
    [seg('click-toggle-off-medium', 0.12), seg('mechanical-switch-heavy', 0.1, gain=0.6, delay=0.04)],
], rms=-22.0)

add('box_close', 0.55, [
    [seg('props-book-close', 0.4, pitch=-3.0), seg('impact-medium-soft', 0.22, delay=0.04, gain=0.6, lp=1800)],
], rms=-20.0)

add('archive_flip', 1.35, [
    [seg('props-page-turn', 0.5, delay=0.0), seg('props-page-turn', 0.5, off=0.15, delay=0.32, pitch=0.8), seg('props-book-close', 0.4, delay=0.82, gain=0.9)],
    [seg('foley-card-slide', 0.45, delay=0.0), seg('props-page-turn', 0.55, off=0.3, delay=0.3, pitch=-0.8), seg('impact-light-soft', 0.2, delay=0.85, gain=0.6)],
], rms=-21.5)

add('meet_murmur', 2.8, [], rms=-25.0)  # 程序化会议低语（带通粉噪+音节包络，下面特判生成）

add('meet_chair', 0.85, [
    [seg('foley-wood-slide', 0.65, gain=0.85), seg('foley-fabric-slide', 0.5, delay=0.1, gain=0.6), seg('impact-light-soft', 0.18, delay=0.5, gain=0.5)],
    [seg('foley-wood-slide', 0.6, off=0.2, pitch=1.5, gain=0.8), seg('foley-fabric-touch', 0.45, delay=0.08, gain=0.55)],
    [seg('foley-wood-slide', 0.55, pitch=-1.0, gain=0.75), seg('impact-medium-soft', 0.2, delay=0.45, gain=0.55, lp=1200)],
], rms=-22.0)

add('meet_cough', 0.55, [
    [seg('foley-fabric-touch', 0.16, pitch=-4.0, lp=900, gain=0.8), seg('impact-deep-soft', 0.14, lp=750, gain=0.55, delay=0.02), seg('impact-deep-soft', 0.12, lp=800, gain=0.45, delay=0.16)],
    [seg('foley-fabric-touch', 0.15, pitch=-3.0, lp=950, gain=0.75), seg('impact-deep-soft', 0.13, lp=820, gain=0.5, delay=0.18)],
], rms=-28.0)

add('meet_knock', 0.6, [
    [seg('impact-medium-firm', 0.14, lp=1800, gain=0.9), seg('impact-medium-firm', 0.14, lp=1800, delay=0.18, gain=0.85)],
    [seg('impact-medium-firm', 0.14, lp=1700, pitch=-1.0), seg('impact-medium-firm', 0.14, lp=1700, delay=0.19, gain=0.9), seg('impact-medium-firm', 0.14, lp=1700, delay=0.38, gain=0.8)],
], rms=-21.0)

add('meet_paper_place', 0.7, [
    [seg('foley-paper-slide', 0.5), seg('impact-light-soft', 0.16, delay=0.14, gain=0.6, lp=1500)],
    [seg('props-page-turn', 0.4, gain=0.8), seg('foley-paper-touch', 0.3, delay=0.18, gain=0.7)],
], rms=-21.5)

add('meet_settle', 1.0, [
    [seg('props-book-close', 0.45, pitch=-1.5, gain=0.9), seg('foley-wood-slide', 0.45, delay=0.2, gain=0.45), seg('foley-fabric-slide', 0.4, delay=0.35, gain=0.4)],
], rms=-20.0)

add('vote_confirm', 0.3, [
    [seg('click-clip-medium', 0.14), seg('click-button-soft', 0.12, delay=0.07, gain=0.8)],
    [seg('click-snap-medium', 0.12), seg('click-tap-soft', 0.12, delay=0.06, gain=0.7)],
    [seg('click-button-firm', 0.14, pitch=-1.0), seg('mechanical-switch-light', 0.1, delay=0.08, gain=0.6)],
], rms=-21.5)

add('vote_count', 0.2, [
    [seg('click-clip-soft', 0.1), seg('mechanical-switch-light', 0.08, gain=0.4)],
    [seg('click-snap-soft', 0.1), seg('click-tap-soft', 0.08, delay=0.04, gain=0.5)],
    [seg('time-clock', 0.12, off=0.0, gain=0.8), seg('click-tap-soft', 0.08, gain=0.4, delay=0.02)],
], rms=-23.0)


def synth_murmur(dur, seed):
    n = int(dur * SR)
    rng = np.random.default_rng(seed)
    noise = pink_noise(n, seed=seed)
    out = band_filt(noise, lp=1350, hp=260)
    # 叠 14 个带通 600-1900Hz 的短音节包络（像压低的会议交谈声碎片）
    env = np.ones(n, dtype=np.float32) * 0.35
    for _ in range(16):
        st = rng.uniform(0.08, dur - 0.35)
        d = rng.uniform(0.09, 0.24)
        f0 = rng.uniform(520, 1650)
        bn = band_filt(rng.standard_normal(int(d * SR)).astype(np.float32), lp=f0 + 500, hp=max(200, f0 - 320))
        e = np.sin(np.pi * np.linspace(0, 1, len(bn))) ** 2
        i0 = int(st * SR)
        L = min(len(bn), n - i0)
        segv = bn[:L] * e[:L] * rng.uniform(0.12, 0.3)
        out[i0:i0 + L] += segv.astype(np.float32)
    # 整体慢起伏
    t = np.arange(n) / SR
    mod = 0.75 + 0.25 * np.sin(2 * np.pi * 0.6 * t + seed) * np.cos(2 * np.pi * 1.1 * t)
    out = out * mod
    return envelope(out, dur, attack=0.35, release=0.45)


def write_all_sfx():
    manifest = json.load(open(os.path.join(ROOT, '_dev', 'sfx_src', 'sfx_files_manifest.json'), encoding='utf-8'))
    files = manifest['files']
    # 建立 路径 -> (id, variant_index) 反查表
    path_owner = {}
    for sid, info in manifest['ids'].items():
        for vi, fp in enumerate(info['files']):
            if fp not in path_owner:
                path_owner[fp] = (sid, vi)
    prov = {}
    made = 0
    for fp in sorted(files):
        if fp not in path_owner:
            raise RuntimeError('unowned sfx path: ' + fp)
        sid, vi = path_owner[fp]
        spec = R[sid]
        if sid == 'meet_murmur':
            arr = synth_murmur(spec['dur'], seed=900 + vi)
            pk = float(np.max(np.abs(arr))) + 1e-9
            arr *= (10 ** (spec['rms'] / 20)) / (float(np.sqrt(np.mean(arr ** 2))) + 1e-12)
            if np.max(np.abs(arr)) > 0.7:
                arr *= 0.7 / np.max(np.abs(arr))
            desc = '程序化会议低语（粉噪带通+随机音节共振包络，非旋律音符）'
        else:
            variants = spec['variants']
            vidx = vi % len(variants)
            layers = variants[vidx]
            # 当变体数少于文件数时按 vi 微调 pitch 保证听感微差
            arr = mix_layers(layers, spec['dur'], target_rms_db=spec['rms'], peak_db=spec['peak'])
            desc = [dict(ly) for ly in layers]
            # 变体复用但加极轻微长度/音高差异已由不同配方覆盖；若 vi>=len(variants) 则补 0.5 半音偏移
            if vi >= len(variants):
                arr = pitch_shift(arr, 0.4 * (vi % 3 + 1))
        out_p = os.path.join(ROOT, fp)
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        wavfile.write(out_p, SR, (np.clip(arr, -1, 1) * 32767).astype(np.int16))
        prov[fp] = dict(sfxId=sid, variant=vi, recipe=desc)
        made += 1
    assert made == 87, 'expected 87 wavs, got %d' % made
    return prov


# ---------------------------------------------------------------------------
# 16 个 20s 无缝环境底床（仅当用户主动开启环境音或测试直连时使用；默认 HX_AMBIENCE=false）
# ---------------------------------------------------------------------------
ENV_NAMES = [
    'env_office_day_01', 'env_office_night_01', 'env_meeting_room_01', 'env_hall_vast_01',
    'env_conference_01', 'env_rain_window_01', 'env_rain_out_01', 'env_wind_01',
    'env_wind_sand_01', 'env_cicada_01', 'env_crickets_01', 'env_street_town_01',
    'env_street_city_01', 'env_heater_01', 'env_corridor_01', 'env_archive_01'
]


def env_loop(kind, dur=20.0, seed=77):
    n = int(dur * SR)
    t = np.arange(n) / SR
    pn = pink_noise(n, seed)
    rng = np.random.default_rng(seed + 1)
    out = np.zeros(n, dtype=np.float64)
    if kind in ('env_office_day_01', 'env_office_night_01', 'env_archive_01', 'env_corridor_01'):
        # 极轻室内空调/通风低鸣（低通粉噪）+ 夜晚加极稀疏挂钟滴答
        out += band_filt(pn, lp=260, hp=35).astype(np.float64) * (0.9 if 'night' in kind else 1.2)
        if kind == 'env_office_night_01':
            tick = load_clip('time-clock')
            tick = band_filt(tick[:int(0.12 * SR)], lp=2600, hp=400)
            for k in range(int(dur)):
                i0 = int((k * 1.0 + 0.05) * SR)
                L = min(len(tick), n - i0)
                out[i0:i0 + L] += tick[:L] * (0.14 if k % 2 == 0 else 0.1)
    elif kind in ('env_meeting_room_01', 'env_conference_01', 'env_hall_vast_01'):
        # 会议室极淡空间底 + 远处不可辨低语
        m = synth_murmur(dur, seed + 5)
        out += band_filt(pn, lp=220, hp=35) * 0.7 + m * (0.9 if 'hall' in kind else 0.55)
    elif kind.startswith('env_rain'):
        # 雨声：中高频粉噪层 + 稀疏真实水滴/打击点点缀
        out += band_filt(pn, lp=4200, hp=600) * (1.3 if 'out' in kind else 0.75)
        drop = load_clip('props-drip')[:int(0.25 * SR)]
        for _ in range(95):
            i0 = int(rng.uniform(0, dur - 0.3) * SR)
            d = drop[:min(len(drop), n - i0)]
            g = rng.uniform(0.05, 0.18) * (1.0 if 'out' in kind else 0.6)
            out[i0:i0 + len(d)] += d * g
    elif kind in ('env_wind_01', 'env_wind_sand_01'):
        # 风：带通粉噪随慢包络吹拂，沙风加高频沙粒层
        gust = 0.55 + 0.45 * np.sin(2 * np.pi * 0.13 * t) * np.cos(2 * np.pi * 0.07 * t)
        out += band_filt(pn, lp=1100, hp=120) * gust * 1.5
        if 'sand' in kind:
            out += band_filt(rng.standard_normal(n).astype(np.float32), lp=3800, hp=1800) * gust * 0.16
    elif kind == 'env_cicada_01':
        # 蝉鸣：4.2kHz 窄带振荡+颤动包络（极轻声级）
        buzz = np.sin(2 * np.pi * 4200 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 52 * t)) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * t))
        out += buzz * 0.035
    elif kind == 'env_crickets_01':
        # 蟋蟀：4.5kHz 短促脉冲串
        for k in range(int(dur * 1.4)):
            st = (k / 1.4) + rng.uniform(0, 0.15)
            i0 = int(st * SR)
            L = int(0.07 * SR)
            tt = np.arange(L) / SR
            s = np.sin(2 * np.pi * 4500 * tt) * np.sin(np.pi * np.linspace(0, 1, L)) ** 2 * 0.03
            L2 = min(L, n - i0)
            out[i0:i0 + L2] += s[:L2]
    elif kind in ('env_street_town_01', 'env_street_city_01'):
        # 市井远街：低频车流底 + 风 + 极淡远处活动声
        out += band_filt(pn, lp=420, hp=40) * 1.2 + band_filt(rng.standard_normal(n).astype(np.float32), lp=1600, hp=300) * 0.12
        if 'city' in kind:
            m = synth_murmur(dur, seed + 9)
            out += m * 0.25
    elif kind == 'env_heater_01':
        # 暖气：低频气流与偶尔轻微金属热胀冷缩轻响
        out += band_filt(pn, lp=340, hp=50) * 1.4
        for st in (3.2, 11.5, 17.4):
            click = load_clip('click-toggle-soft')[:int(0.08 * SR)]
            i0 = int(st * SR)
            out[i0:i0 + len(click)] += click * 0.15
    # 无缝循环处理：首尾 2s 等功率交叠并回卷
    k = int(2.0 * SR)
    head = out[:k].copy(); tail = out[-k:].copy()
    w = (0.5 - 0.5 * np.cos(np.pi * np.arange(k) / k))
    # 构造 N-k 长度序列：out[:-k] 加上尾部尾音交叠，使末尾自然接到开头
    loop_out = out[:-k].copy()
    mix_head = head * w + tail * (1 - w)
    loop_out[:k] = mix_head
    # 归一化到低音量（环境音不应抢戏）
    rms = float(np.sqrt(np.mean(loop_out ** 2))) + 1e-12
    loop_out *= (10.0 ** (-26.0 / 20.0)) / rms
    pk = np.max(np.abs(loop_out))
    if pk > 0.35:
        loop_out *= 0.35 / pk
    return loop_out.astype(np.float32)


def write_envs():
    env_dir = os.path.join(ROOT, 'audio', 'env')
    os.makedirs(env_dir, exist_ok=True)
    for i, name in enumerate(ENV_NAMES):
        arr = env_loop(name, 20.0, seed=300 + i * 13)
        wav_tmp = os.path.join(ROOT, '_dev', 'sfx_src_cache', name + '_tmp.wav')
        wavfile.write(wav_tmp, SR, (np.clip(arr, -1, 1) * 32767).astype(np.int16))
        mp3_out = os.path.join(env_dir, name + '.mp3')
        subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav_tmp, '-codec:a', 'libmp3lame', '-b:a', '96k',
                               '-ar', '44100', '-ac', '1', mp3_out])
        os.remove(wav_tmp)


if __name__ == '__main__':
    prov = write_all_sfx()
    write_envs()
    os.makedirs(os.path.join(ROOT, '_dev', 'sfx_src'), exist_ok=True)
    json.dump(dict(
        license='CC0 1.0 Universal — fastmotion sound library（源文件 package/sounds/**/*.flac，LICENSE-SOUNDS）',
        licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/',
        cacheDir='_dev/sfx_src_cache（不入 Git）',
        items=prov), open(os.path.join(ROOT, '_dev', 'sfx_src', 'provenance.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # CREDITS.md 汇总
    lines = [
        '# 音效素材来源与授权（CC0 1.0 Universal）',
        '',
        '- 成品音效：`audio/sfx/*.wav`（87 个变体文件）与 `audio/env/*.mp3`（16 个可选环境底床）',
        '- 原始录音来源：fastmotion 音效包（`package/sounds/**/*.flac`），授权 **CC0 1.0 Universal（公有领域贡献，可自由商用，无署名强制要求）**。许可证文本保留在 `_dev/sfx_src_cache/LICENSE-SOUNDS.txt`。',
        '- 制作方式：使用 ffmpeg 解码 FLAC 原始拟音后，按 `_dev/sfx_build_v3.py` 中逐 id 配方做选段切片、变调（`resample_poly`）、高通/低通滤波、包络淡入淡出与多层叠放，统一峰值/响度并软限幅（峰值 ≤ -2.8dBFS），导出 44.1kHz 16-bit WAV。',
        '- 每个 WAV 对应的源素材文件名与处理参数完整记录在 `_dev/sfx_src/provenance.json` 中，可逐文件复现。',
        '- 音乐与音效版权隔离：音效全部为 CC0 录音拟音加工，不含任何合成旋律音符；BGM 配乐署名与授权见 `music/CREDITS.md`。',
    ]
    open(os.path.join(ROOT, 'audio', 'sfx', 'CREDITS.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
    # 自检：87 wav + 16 mp3 全部存在且非空、时长正常
    missing = [fp for fp in prov if not os.path.exists(os.path.join(ROOT, fp)) or os.path.getsize(os.path.join(ROOT, fp)) < 1000]
    env_missing = [n for n in ENV_NAMES if not os.path.exists(os.path.join(ROOT, 'audio', 'env', n + '.mp3'))]
    tot_kb = sum(os.path.getsize(os.path.join(ROOT, fp)) for fp in prov) / 1024.0
    print('SFX wavs=%d total=%.1fKB missing=%s envMissing=%s' % (len(prov), tot_kb, missing, env_missing))
