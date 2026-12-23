# -*- coding: utf-8 -*-
"""DEPRECATED: pure-synth renderer, superseded by sf_render.py (GeneralUser GS sampled).
Do NOT run this directly; it would overwrite music/*.mp3 with oscillator synthesis."""
import argparse, importlib, json, os, subprocess, sys, time
import numpy as np
from scipy.io import wavfile
from engine import SR

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(REPO, 'music')
WAV_DIR = os.path.join(HERE, '_wav')
os.makedirs(WAV_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

AUTHOR = 'QoderCN（原创配乐·程序化合成）'
LICENSE = '原创配乐：由 QoderCN 为《红线之上》专门以程序化音频合成创作（2026-12-20），不含任何采样与第三方素材，随本游戏交付并可自由用于本游戏及其宣传。'

# id -> (module, function, title, loop)
REG = {
    'shanhe': ('tracks_theme', 'track_shanhe', '山河序曲', True),
    'shitu': ('tracks_theme', 'track_shitu', '漫漫仕途', True),
    'anliu': ('tracks_theme', 'track_anliu', '暗流', True),
    'renjian': ('tracks_theme', 'track_renjian', '人间烟火', True),
    'shidai': ('tracks_theme', 'track_shidai', '时代回响', True),
    'luomu': ('tracks_theme', 'track_luomu', '落幕之后', False),
    'intl-neg': ('tracks_intl', 'track_intl_neg', '圆桌', True),
    'intl-conf': ('tracks_intl', 'track_intl_conf', '同声', True),
    'intl-coop': ('tracks_intl', 'track_intl_coop', '通商', True),
    'intl-crisis': ('tracks_intl', 'track_intl_crisis', '警报', True),
    'intl-war': ('tracks_intl', 'track_intl_war', '前线', True),
    'intl-win': ('tracks_intl', 'track_intl_win', '代价', False),
    'intl-lose': ('tracks_intl', 'track_intl_lose', '失守', False),
    'intl-cease': ('tracks_intl', 'track_intl_cease', '停火线', True),
    'intl-rebuild': ('tracks_intl', 'track_intl_rebuild', '重建', True),
    'c-donglan': ('tracks_country', 'track_c_donglan', '东澜', True),
    'c-veylan': ('tracks_country', 'track_c_veylan', '维朗联邦', True),
    'c-xihe': ('tracks_country', 'track_c_xihe', '曦和', True),
    'c-beiyuan': ('tracks_country', 'track_c_beiyuan', '北原联合体', True),
    'c-canglan': ('tracks_country', 'track_c_canglan', '沧澜', True),
    'c-chisha': ('tracks_country', 'track_c_chisha', '赤砂', True),
    'npc-boss': ('tracks_npc', 'track_npc_boss', '引路人', True),
    'npc-rival': ('tracks_npc', 'track_npc_rival', '对头', True),
    'npc-family': ('tracks_npc', 'track_npc_family', '灯下', True),
    'npc-faction': ('tracks_npc', 'track_npc_faction', '派系领袖', True),
    'npc-mentor': ('tracks_npc', 'track_npc_mentor', '老教员', True),
}

ORDER = list(REG.keys())


def ffprobe(path):
    cmd = ['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path]
    out = subprocess.check_output(cmd, stderr=subprocess.STDOUT)
    info = json.loads(out.decode('utf-8', 'replace'))
    st = info['streams'][0]
    fmt = info['format']
    return dict(dur=float(fmt.get('duration', 0)), bitrate=int(fmt.get('bit_rate', 0)),
                size=int(fmt.get('size', 0)), sr=int(st.get('sample_rate', 0)),
                ch=int(st.get('channels', 0)), codec=st.get('codec_name'))


def seam_risk(audio):
    """Boundary jump relative to the 99.9th percentile of adjacent-sample diffs."""
    d = np.abs(np.diff(audio.astype(np.float64)))
    jump = float(np.max(np.abs(audio[0] - audio[-1])))
    p999 = float(np.percentile(d, 99.9))
    return jump, jump / max(p999, 1e-9)


def circular_crossfade(audio, k=2048):
    """Rotate the loop by k samples and equal-power crossfade, removing the hard seam."""
    n = len(audio)
    if n <= 2 * k:
        return audio
    t = np.arange(k) / float(k)
    w_in = np.sin(0.5 * np.pi * t)[:, None]
    w_out = np.cos(0.5 * np.pi * t)[:, None]
    y = audio.copy()
    y[:k] = audio[:k] * w_in + audio[n - k:] * w_out
    return y[:n - k]


def render_one(tid, log=print):
    modname, fn_name, title, loop = REG[tid]
    mod = importlib.import_module(modname)
    t0 = time.time()
    mix = getattr(mod, fn_name)()
    if mix.loop:
        audio = mix.finish()
    else:
        audio = mix.finish(fade_out=2.0)
    t_render = time.time() - t0
    # conditionally repair loop seam with a circular equal-power crossfade
    xf = ''
    if mix.loop:
        jump, risk = seam_risk(audio)
        audio = circular_crossfade(audio, k=2048)
        jump2, risk2 = seam_risk(audio)
        xf = ' xfade(risk %.2f->%.2f)' % (risk, risk2)
    # seam / stats on float audio
    peak = float(np.max(np.abs(audio)))
    rms = float(np.sqrt(np.mean(audio.astype(np.float64) ** 2)))
    seam = float(np.max(np.abs(audio[0] - audio[-1])))
    head_rms = float(np.sqrt(np.mean(audio[:int(0.05 * SR)].astype(np.float64) ** 2)))
    tail_rms = float(np.sqrt(np.mean(audio[-int(0.05 * SR):].astype(np.float64) ** 2)))
    pcm = (np.clip(audio, -1.0, 1.0) * 32767.0).astype(np.int16)
    wavp = os.path.join(WAV_DIR, tid + '.wav')
    wavfile.write(wavp, SR, pcm)
    mp3p = os.path.join(OUT_DIR, tid + '.mp3')
    comment = ('%s | %s | %s | 时长 %.2fs | 原创配乐（QoderCN 为《红线之上》程序化合成，随游戏一并交付）'
               % (title, '循环（无缝，接回开头）' if loop else '单次', '128kbps CBR 44.1kHz 立体声', len(audio) / SR))
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', wavp, '-codec:a', 'libmp3lame', '-b:a', '128k',
           '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
           '-metadata', 'title=' + title, '-metadata', 'artist=' + AUTHOR,
           '-metadata', 'album=红线之上 原创配乐', '-metadata', 'date=2026',
           '-metadata', 'comment=' + comment, mp3p]
    subprocess.check_call(cmd)
    info = ffprobe(mp3p)
    ok = (info['ch'] == 2 and info['sr'] == 44100 and 128000 <= info['bitrate'] <= 192000
          and info['size'] <= 1500000 and 60.0 <= info['dur'] <= 150.0)
    log('[%s] %s %.2fs | mp3 %.2fs %dkbps %d bytes ch%d sr%d | peak %.2f rms %.3f seam %.4f head/tail %.3f/%.3f | %.1fs %s%s'
        % (tid, 'LOOP' if loop else 'ONCE', len(audio) / SR, info['dur'], round(info['bitrate'] / 1000),
           info['size'], info['ch'], info['sr'], peak, rms, seam, head_rms, tail_rms, t_render, 'OK' if ok else 'CHECK', xf))
    return dict(id=tid, title=title, loop=loop, dur=info['dur'], size=info['size'],
                bitrate=info['bitrate'], ok=ok, peak=peak, rms=rms, seam=seam, render_s=t_render)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    args = ap.parse_args()
    ids = args.ids or ORDER
    results = []
    for tid in ids:
        if tid not in REG:
            print('unknown id', tid); continue
        try:
            results.append(render_one(tid))
        except ModuleNotFoundError as e:
            print('[%s] skipped (module pending: %s)' % (tid, e))
        except Exception as e:
            print('[%s] ERROR %s: %s' % (tid, type(e).__name__, e))
    print('DONE', len(results), 'tracks; all ok =', all(r['ok'] for r in results))
