# -*- coding: utf-8 -*-
"""阶段三批量音乐渲染与修复驱动（v2 多声部连续渲染 + 多进程并行）。

用法：
  py -3.12 _dev/music_src/render_v3_batch.py --out-dir <dir> [--workers 3] [--only id1,id2]
产出后自动用 audit_pcm.mp3_feats 逐曲验收硬指标并写 <out-dir>/_render_report.json。
"""
import os, sys, json, time, argparse
import numpy as np
import multiprocessing as mp

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))

import sf_render_v2 as v2
from scipy.io import wavfile
from scipy import signal as spsig
import subprocess

# 每曲精调参数：(rms_db, ls_db, hs_db)
TUNE = {
    'shanhe': (-19.2, -3.5, 2.0),
    'shitu': (-19.4, -4.0, 2.2),
    'anliu': (-19.2, -6.0, 2.4),
    'renjian': (-19.2, -4.0, 2.0),
    'shidai': (-19.2, -4.8, 2.0),
    'meet-council': (-19.0, -4.2, 2.4),
    'econ-market': (-19.0, -3.5, 2.5),
    'gov-night': (-19.4, -3.5, 2.4),
    'hist-moment': (-18.8, -4.2, 2.0),
    'intl-neg': (-19.0, -2.0, 2.0),
    'intl-conf': (-19.0, -2.0, 2.0),
    'intl-coop': (-19.0, -4.2, 2.0),
    'intl-crisis': (-19.0, -4.5, 2.5),
    'intl-war': (-18.8, -4.5, 2.4),
    'intl-win': (-19.0, -4.5, 2.0),
    'intl-lose': (-19.0, -5.2, 2.0),
    'intl-cease': (-19.2, -5.5, 2.2),
    'intl-rebuild': (-19.0, -4.0, 2.0),
    'c-donglan': (-19.2, -1.5, 2.0),
    'c-veylan': (-19.0, -4.0, 2.0),
    'c-xihe': (-19.0, -4.5, 2.0),
    'c-beiyuan': (-19.0, -3.0, 2.0),
    'c-canglan': (-19.2, -4.8, 2.2),
    'c-chisha': (-19.0, -3.0, 2.0),
    'npc-boss': (-19.0, -2.5, 2.0),
    'npc-rival': (-19.2, -5.8, 2.2),
    'npc-family': (-19.0, -3.0, 2.0),
    'npc-faction': (-19.0, -4.0, 2.0),
    'npc-mentor': (-19.0, -2.5, 2.0),
}

for sid in ('npc-boss-shadow', 'npc-rival-shadow', 'npc-family-shadow', 'npc-faction-shadow', 'npc-mentor-shadow'):
    TUNE[sid] = (-19.0, -4.8, 2.2)
TUNE['npc-family-shadow'] = (-19.2, -4.2, 2.2)
TUNE['npc-mentor-shadow'] = (-19.4, -3.8, 2.4)

END_TUNES = {
    'luomu-legacy': (-18.8, -4.5, 2.0), 'luomu-success': (-18.8, -4.0, 2.2),
    'luomu-ideal': (-18.8, -4.0, 2.2), 'luomu-blocked': (-19.0, -4.8, 2.0),
    'luomu-peak': (-19.0, -5.2, 2.0), 'luomu-lonely': (-19.6, -3.8, 2.2),
    'luomu-regret': (-19.4, -4.2, 2.0),
}
TUNE.update(END_TUNES)

# 中文标题映射（用于 ID3 与后续鉴赏室展示）
TITLES_V3 = {
    'meet-council': '议程之上', 'econ-market': '脉动之城', 'gov-night': '夜灯', 'hist-moment': '大潮',
    'npc-boss-shadow': '引路人·夜雨', 'npc-rival-shadow': '对头·逆转', 'npc-family-shadow': '灯下·凉秋',
    'npc-faction-shadow': '派系·暗涌', 'npc-mentor-shadow': '老教员·秋深',
    'luomu-legacy': '山河为名', 'luomu-success': '功成身退', 'luomu-ideal': '初心如愿',
    'luomu-blocked': '壮志未酬', 'luomu-peak': '高处寒', 'luomu-lonely': '灯下独行', 'luomu-regret': '晚钟遗恨',
}

_RR = None


def _init_worker():
    global _RR
    # 屏蔽 worker 内的 print 噪音，集中回报
    _RR = v2.ContinuousVoiceRenderer()


def _do_one(tid):
    rms_db, ls_db, hs_db = TUNE.get(tid, (-19.0, -4.0, 2.0))
    title_ov = TITLES_V3.get(tid)
    loop_override = True if tid in ('npc-boss-shadow', 'npc-rival-shadow', 'npc-family-shadow', 'npc-faction-shadow', 'npc-mentor-shadow') else None
    try:
        info = v2.render_track_v2(
            tid, out_id=tid, loop_override=loop_override,
            out_dir=_OUT_DIR, wav_dir=_WAV_DIR, rms_db=rms_db, renderer=_RR,
            ls_db=ls_db, hs_db=hs_db, title_override=title_ov, log=lambda s: None)
        info['ok'] = True
    except Exception as ex:
        import traceback
        info = {'id': tid, 'ok': False, 'error': str(ex), 'trace': traceback.format_exc()[-800:]}
    return info


_OUT_DIR = ''
_WAV_DIR = ''


def _init_spawn(od, wd):
    global _OUT_DIR, _WAV_DIR, _RR
    _OUT_DIR = od; _WAV_DIR = wd
    _RR = v2.ContinuousVoiceRenderer()


def restore_stereo_special(out_dir, wav_dir):
    """把 cold-water（双单声道、偏轻）与 easter（单声道）做真实厅堂立体声场重建与响度归一。"""
    import engine
    results = []
    specs = [
        ('cold-water', os.path.join(ROOT, 'music', 'cold-water-event.mp3'), 'cold-water', -20.8, 'chamber', 0.42, -3.0),
        ('easter', os.path.join(ROOT, 'music', 'easter-egg.mp3'), 'easter-egg', -20.4, 'hall', 0.5, -3.5),
    ]
    for tid, src, out_name, rms_db, ir_kind, wet_amt, ls_db in specs:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'],
                             capture_output=True).stdout
        x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
        mono = x.mean(axis=1)
        ir = engine._make_ir(ir_kind)   # (L, 2) decorrelated stereo IR
        # 立体声混响尾巴卷积
        wet = np.zeros_like(x)
        for ch in range(2):
            wet[:, ch] = spsig.fftconvolve(mono, ir[:, ch], mode='full')[:len(mono)]
        # 湿润度与干燥声像保留
        mix = x * (1.0 - wet_amt * 0.35) + wet * (wet_amt * 2.2)
        # 母带低架与高架轻整
        sos = np.vstack([v2._shelf_sos(170, ls_db, 0.72, 'low'), v2._shelf_sos(3000, 1.5, 0.7, 'high')])
        mix = spsig.sosfilt(sos, mix, axis=0)
        mix *= (10.0 ** (rms_db / 20.0)) / (float(np.sqrt(np.mean(mix ** 2))) + 1e-12)
        peak = float(np.max(np.abs(mix)))
        if peak > 0.88:
            mix *= 0.88 / peak
        # 尾部 2.2s 余弦淡出保证干净收尾
        nf = int(2.2 * 44100)
        mix[-nf:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(nf) / nf))[:, None]
        wavp = os.path.join(wav_dir, out_name + '.wav')
        mp3p = os.path.join(out_dir, out_name + '.mp3')
        wavfile.write(wavp, 44100, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
        subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', wavp, '-codec:a', 'libmp3lame', '-b:a', '160k',
                               '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
                               '-metadata', 'title=' + ('冷水' if tid == 'cold-water' else '画像之前'),
                               '-metadata', 'artist=QoderCN（原创配乐·立体声厅堂母带修复）',
                               '-metadata', 'album=红线之上 原创配乐',
                               '-metadata', 'comment=原创配乐《%s》立体声场重建与响度母带修复（基于原曲录音，非合成音符）' % out_name, mp3p])
        results.append(dict(id=tid, out=out_name + '.mp3', ok=True))
    return results


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out-dir', required=True)
    ap.add_argument('--wav-dir', default=None)
    ap.add_argument('--workers', type=int, default=3)
    ap.add_argument('--only', default=None)
    ap.add_argument('--skip-existing', action='store_true')
    args = ap.parse_args()

    out_dir = os.path.abspath(args.out_dir)
    wav_dir = os.path.abspath(args.wav_dir or os.path.join(out_dir, '_wav'))
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(wav_dir, exist_ok=True)
    globals()['_OUT_DIR'] = out_dir
    globals()['_WAV_DIR'] = wav_dir
    # 让 fork/spawn 子进程继承路径
    os.environ['HX_V3_OUT'] = out_dir
    os.environ['HX_V3_WAV'] = wav_dir

    t_all = time.time()
    # 先确定全集
    mods, _ = v2.patch_modules()
    v3_reg = dict(getattr(mods['tracks_v3'], 'REG', {}))
    import render as R
    ids = [k for k in R.REG.keys() if k != 'luomu']
    for k in v3_reg:
        if k not in ids:
            ids.append(k)
    # 保留原有顺序 + v3 新增排后
    if args.only:
        want = set(args.only.split(','))
        ids = [i for i in ids if i in want]
    if args.skip_existing:
        ids = [i for i in ids if not os.path.exists(os.path.join(out_dir, i + '.mp3'))]
    print('To render %d tracks with %d workers -> %s' % (len(ids), args.workers, out_dir), flush=True)

    # 用 spawn + 顶层 initializer 显式传递输出目录（跨平台一致）
    ctx = mp.get_context('spawn')
    with ctx.Pool(processes=args.workers, initializer=_init_spawn, initargs=(out_dir, wav_dir)) as pool:
        results = []
        for i, r in enumerate(pool.imap_unordered(_do_one, ids)):
            results.append(r)
            print('[%d/%d] %s ok=%s dur=%s rms=%s peak=%s low=%s dyn=%s side=%s sec=%s' % (
                i + 1, len(ids), r.get('id'), r.get('ok'), r.get('dur'), r.get('rmsDb'), r.get('peakDb'),
                r.get('low200Pct'), r.get('dynP90P10'), r.get('sideMidDb'), r.get('renderSec')), flush=True)
            if not r.get('ok'):
                print('   ERROR:', r.get('error'), '\n', r.get('trace'), flush=True)
    sp = restore_stereo_special(out_dir, wav_dir)
    print('special stereo restored:', sp, flush=True)

    from audit_pcm import mp3_feats
    feats = {}
    for fn in sorted(os.listdir(out_dir)):
        if fn.endswith('.mp3'):
            feats[fn[:-4]] = mp3_feats(os.path.join(out_dir, fn))
    summary = dict(totalSec=round(time.time() - t_all, 1), count=len(feats), results=results,
                   special=sp, pcm=feats)
    json.dump(summary, open(os.path.join(out_dir, '_render_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('ALL DONE in %.1fs, mp3 count=%d' % (time.time() - t_all, len(feats)), flush=True)
