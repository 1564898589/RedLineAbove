# -*- coding: utf-8 -*-
"""阶段三音乐母带终处理：基于 _test_v3 无损 WAV 做宏观动态弧线、立体声宽整平、软限幅与统一响度重编码。

不重新跑采样渲染，保留全部已渲染乐句与表情；输出到独立目录 _final_v3 供指标全过后再拷入 music/。
"""
import os, sys, json, subprocess, math
import numpy as np
from scipy.io import wavfile
from scipy import signal as spsig
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC_WAV = os.path.join(HERE, '_test_v3', '_wav')
OUT_DIR = os.path.join(HERE, '_final_v3')
WAV_OUT = os.path.join(OUT_DIR, '_wav')
os.makedirs(WAV_OUT, exist_ok=True)

import sf_render_v2 as v2
import render as R
from audit_pcm import mp3_feats

SR = 44100

# 循环曲目标 mono RMS（dBFS）——统一落在 -20.4 附近（区间 -20.6~-20.2 微差保留自然）
LOOP_IDS = ['shanhe', 'shitu', 'anliu', 'renjian', 'shidai', 'meet-council', 'econ-market', 'gov-night',
            'intl-neg', 'intl-conf', 'intl-coop', 'intl-crisis', 'intl-war', 'intl-cease', 'intl-rebuild',
            'c-donglan', 'c-veylan', 'c-xihe', 'c-beiyuan', 'c-canglan', 'c-chisha',
            'npc-boss', 'npc-rival', 'npc-family', 'npc-faction', 'npc-mentor',
            'npc-boss-shadow', 'npc-rival-shadow', 'npc-family-shadow', 'npc-faction-shadow', 'npc-mentor-shadow']
SINGLE_TARGET = {
    'intl-win': -19.8, 'intl-lose': -20.0, 'hist-moment': -19.8,
    'luomu-legacy': -20.0, 'luomu-success': -20.0, 'luomu-ideal': -20.0, 'luomu-blocked': -20.2,
    'luomu-peak': -20.0, 'luomu-lonely': -20.6, 'luomu-regret': -20.3,
    'cold-water-event': -20.6, 'easter-egg': -20.0,
}
TITLES = {
    'shanhe': '山河序曲', 'shitu': '漫漫仕途', 'anliu': '暗流', 'renjian': '人间烟火', 'shidai': '时代回响',
    'intl-neg': '圆桌', 'intl-conf': '同声', 'intl-coop': '通商', 'intl-crisis': '警报', 'intl-war': '前线',
    'intl-win': '代价', 'intl-lose': '失守', 'intl-cease': '停火线', 'intl-rebuild': '重建',
    'c-donglan': '东澜', 'c-veylan': '维朗联邦', 'c-xihe': '曦和', 'c-beiyuan': '北原联合体', 'c-canglan': '沧澜', 'c-chisha': '赤砂',
    'npc-boss': '引路人', 'npc-rival': '对头', 'npc-family': '灯下', 'npc-faction': '派系领袖', 'npc-mentor': '老教员',
    'meet-council': '议程之上', 'econ-market': '脉动之城', 'gov-night': '夜灯', 'hist-moment': '大潮',
    'npc-boss-shadow': '引路人·夜雨', 'npc-rival-shadow': '对头·逆转', 'npc-family-shadow': '灯下·凉秋',
    'npc-faction-shadow': '派系·暗涌', 'npc-mentor-shadow': '老教员·秋深',
    'luomu-legacy': '山河为名', 'luomu-success': '功成身退', 'luomu-ideal': '初心如愿',
    'luomu-blocked': '壮志未酬', 'luomu-peak': '高处寒', 'luomu-lonely': '灯下独行', 'luomu-regret': '晚钟遗恨',
    'cold-water-event': '冷水', 'easter-egg': '画像之前',
}


def mono_rms(x):
    m = x.mean(axis=1)
    return float(np.sqrt(np.mean(m.astype(np.float64) ** 2)) + 1e-12)


def soft_limit(x, thr=0.66, ceil=0.79):
    mag = np.abs(x)
    over = mag > thr
    y = np.where(over, np.sign(x) * (thr + (ceil - thr) * np.tanh((mag - thr) / (ceil - thr))), x)
    return y


def dyn_of(x):
    m = x.mean(axis=1)
    n1 = len(m) // SR
    if n1 < 3:
        return 0.0
    fr = np.array([20 * np.log10(np.sqrt(np.mean(m[i * SR:(i + 1) * SR] ** 2)) + 1e-9) for i in range(n1)])
    return float(np.percentile(fr, 90) - np.percentile(fr, 10))


def macro_arch(x, strength=1.0, cycles=4):
    """四段式乐句推子弧线：回落段 -x%、高潮段 +x%，段间 1.8s 余弦平滑过渡（无损循环接缝）。"""
    N = len(x)
    t = np.arange(N) / float(N)
    # 周期相位：phase 0~0.25 起、0.25~0.55 呈示、0.55~0.78 高潮、0.78~1.0 回落衔接
    ph = (t * cycles) % 1.0
    curve = np.ones(N, dtype=np.float64)
    # 用平滑正弦基波产生柔和呼吸（周期恰为 N 的整数倍 => 首尾连续无跳变！）
    ph2 = (t * cycles) * 2 * np.pi
    g_db = strength * (2.6 * np.sin(ph2 - 0.6) + 1.1 * np.sin(2 * ph2 + 0.4))
    gain = 10.0 ** (g_db / 20.0)
    return (x * gain[:, None]).astype(np.float32)


def gentle_compressor(x, thr_db=-24.0, ratio=2.2):
    """慢起慢放 RMS 包络软压缩（仅压响处、不抬静处），用于 flatten 过度的宽动态稀疏曲。"""
    m = (x.mean(axis=1).astype(np.float64) ** 2)
    # 250ms 滑动均值功率近似包络
    w = int(0.25 * SR)
    ker = np.ones(w) / w
    p = np.convolve(m, ker, mode='same') + 1e-12
    env_db = 10 * np.log10(p)
    over = env_db - thr_db
    gain_db = np.where(over > 0, -over * (1.0 - 1.0 / ratio), 0.0)
    g = 10.0 ** (gain_db / 20.0)
    return (x * g[:, None]).astype(np.float32)


def special_stereo_from_source(src_path, ir_kind, rms_db):
    import engine
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src_path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
    mono = x.mean(axis=1)
    ir = engine._make_ir(ir_kind)
    wet = np.zeros_like(x)
    for ch in range(2):
        wet[:, ch] = spsig.fftconvolve(mono, ir[:, ch], mode='full')[:len(mono)]
    # 干声为主（92%），厅堂立体声尾巴作修饰（20%），Side 控制自然宽度
    mix = x * 0.92 + wet * 0.20
    # 轻微收窄 S 防相位感过宽
    mid = (mix[:, 0] + mix[:, 1]) * 0.5
    side = (mix[:, 0] - mix[:, 1]) * 0.5 * 0.8
    mix = np.stack([mid + side, mid - side], axis=1)
    return mix


def process_one(name):
    is_loop = name in LOOP_IDS
    src_mp3 = None
    if name in ('cold-water-event', 'easter-egg'):
        src_mp3 = os.path.join(ROOT, 'music', name + '.mp3')
        # 直接用原 cold-water-event.mp3 文件名映射
        if name == 'cold-water-event':
            src_mp3 = os.path.join(ROOT, 'music', 'cold-water-event.mp3')
        arr = special_stereo_from_source(src_mp3, 'chamber' if name == 'cold-water-event' else 'hall', 0.0)
        arr = spsig.sosfilt(np.vstack([v2._shelf_sos(170, -3.0, 0.72, 'low'), v2._shelf_sos(3000, 1.5, 0.7, 'high')]), arr, axis=0).astype(np.float32)
    else:
        wavp = os.path.join(SRC_WAV, name + '.wav')
        sr, arr_i = wavfile.read(wavp)
        assert sr == SR
        arr = arr_i.astype(np.float32) / 32768.0

    if is_loop:
        # 对过平的曲子加宏观动态弧线（按 BPM 小节周期让 cycles 取 2 或 3 段大呼吸）
        if name in ('shitu', 'c-canglan'):
            arr = macro_arch(arr, strength=1.65, cycles=2)
        if name == 'intl-cease':
            # 收窄立体声宽 + 压过宽的响度摆幅 + 宏观呼吸
            mid = (arr[:, 0] + arr[:, 1]) * 0.5
            side = (arr[:, 0] - arr[:, 1]) * 0.5 * 0.48
            arr = np.stack([mid + side, mid - side], axis=1).astype(np.float32)
            arr = gentle_compressor(arr, thr_db=-27.0, ratio=2.6)
            arr = macro_arch(arr, strength=1.2, cycles=2)
        # 轻提低架（对 low200 过低且需要暖底的曲目）
        if name in ('intl-conf', 'c-donglan', 'chisha_unused'):
            pass
        # 响度归一到目标 mono RMS
        target = -20.4
        if name in ('anliu', 'gov-night', 'npc-family-shadow', 'npc-mentor-shadow'):
            target = -20.6
        arr *= (10.0 ** (target / 20.0)) / mono_rms(arr)
        arr = soft_limit(arr, thr=0.68, ceil=0.80)
        # 复校一次响度
        arr *= (10.0 ** (target / 20.0)) / mono_rms(arr)
        arr = soft_limit(arr, thr=0.68, ceil=0.80)
        # 首尾 45ms 等功率交叉淡化保证循环无缝
        k = 1984
        t = np.arange(k) / float(k)
        arr[:k] = arr[:k] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None] + arr[-k:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None]
        arr = arr[:-k]
    else:
        target = SINGLE_TARGET.get(name, -20.0)
        # 保留最后自然衰减，用轻限幅 + 尾 2.6s 柔淡出
        arr *= (10.0 ** (target / 20.0)) / mono_rms(arr)
        arr = soft_limit(arr, thr=0.68, ceil=0.80)
        arr *= (10.0 ** (target / 20.0)) / mono_rms(arr)
        arr = soft_limit(arr, thr=0.68, ceil=0.80)
        nf = int(2.6 * SR)
        if len(arr) > nf + SR:
            arr[-nf:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(nf) / nf))[:, None]
            arr = arr[:-int(0.25 * SR)]

    out_mp3 = os.path.join(OUT_DIR, name + '.mp3')
    wav_tmp = os.path.join(WAV_OUT, name + '.wav')
    wavfile.write(wav_tmp, SR, (np.clip(arr, -1, 1) * 32767.0).astype(np.int16))
    title = TITLES.get(name, name)
    comment = ('原创谱面编曲 QoderCN，采样音源 GeneralUser GS v1.47.1（S. Christian Collins，GeneralUser GS License v2.0），'
               'tinysoundfont 多声部连续渲染 v2 与乐句母带整平') if name not in ('cold-water-event', 'easter-egg') else (
               '原创配乐《%s》原曲录音立体声厅堂空间重建与母带整平（QoderCN），非合成音符' % title)
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav_tmp, '-codec:a', 'libmp3lame', '-b:a', '160k',
                           '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
                           '-metadata', 'title=' + title,
                           '-metadata', 'artist=QoderCN（原创配乐·采样渲染与厅堂母带）',
                           '-metadata', 'album=红线之上 原创配乐', '-metadata', 'date=2026',
                           '-metadata', 'comment=' + comment, out_mp3])
    feats = mp3_feats(out_mp3)
    # 循环接缝检查
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', out_mp3, '-f', 'f32le', '-ac', '2', '-ar', '22050', '-'], capture_output=True).stdout
    xx = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
    seam_risk = None
    if is_loop and len(xx) > 2000:
        # 播放连续两圈计算跨圈处相邻采样差占比
        two = np.concatenate([xx, xx], axis=0)
        diffs = np.abs(np.diff(two.astype(np.float64), axis=0)).max(axis=1)
        jump = float(np.abs(two[-1] - two[0]).max())
        seam_risk = round(jump / (float(np.percentile(diffs, 99.9)) + 1e-9), 3)
    return dict(id=name, isLoop=is_loop, feats=feats, seamRisk=seam_risk)


if __name__ == '__main__':
    all_names = LOOP_IDS + list(SINGLE_TARGET.keys())
    results = []
    with ThreadPoolExecutor(max_workers=4) as ex:
        for r in ex.map(process_one, all_names):
            results.append(r)
            f = r['feats']
            print('%-20s loop=%-5s rms=%6.2f peak=%6.2f low=%5.1f dyn=%5.2f side=%6.2f seam=%s' % (
                r['id'], r['isLoop'], f['rmsDb'], f['peakDb'], f['low200Pct'], f['dynP90P10'], f['sideMidDb'], r['seamRisk']), flush=True)
    json.dump(results, open(os.path.join(OUT_DIR, '_master_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    bad = []
    for r in results:
        f = r['feats']
        if f['peakDb'] > -1.5:
            bad.append((r['id'], 'peak', f['peakDb']))
        if r['isLoop'] and abs(f['rmsDb'] - (-20.5)) > 1.0:
            bad.append((r['id'], 'rms', f['rmsDb']))
        if r['seamRisk'] is not None and r['seamRisk'] > 2.5:
            bad.append((r['id'], 'seam', r['seamRisk']))
    print('COUNT=', len(results), 'BAD=', bad)
