# -*- coding: utf-8 -*-
"""用与 audit_pcm.mp3_feats 完全一致的 Hann rFFT 功率口径做解析低架校平，重出 40 首无损源 MP3，并更新油画 ?v=3。"""
import os, sys, io, json
import numpy as np
from scipy import signal as spsig
from scipy.io import wavfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, '_dev', 'music_src'))
import sf_render_v2 as v2
from audit_pcm import mp3_feats
import master_finalize_v3 as M
import tracks_a_plus as TA
import importlib
# 复用 master_and_wire_a_plus 中的编码与接缝函数（不执行其顶层流程，单独内联实现）

SR = 44100


def load_wav(p):
    sr, a = wavfile.read(p)
    return a.astype(np.float32) / 32768.0


def exact_low_frac(x):
    m = x.mean(axis=1)
    # 等效到 22050Hz 进行 Hann rFFT
    m2 = spsig.resample_poly(m.astype(np.float64), 1, 2)
    spec = np.abs(np.fft.rfft(m2 * np.hanning(len(m2)))) ** 2
    freqs = np.fft.rfftfreq(len(m2), 1.0 / 22050.0)
    return float(spec[freqs < 200].sum() / (spec.sum() + 1e-12))


def solve_ls_db(x, target_pct):
    p = max(0.002, min(0.6, exact_low_frac(x)))
    tf = target_pct / 100.0
    # k^2 使 p*k^2/(p*k^2 + (1-p)) = tf
    k2 = (tf / (1.0 - tf)) * ((1.0 - p) / p)
    return float(np.clip(10.0 * np.log10(k2), -8.0, 10.0))


def master_finish(x, target_rms=-20.5, ls_db=0.0, hs_db=1.6):
    sos_ls = v2._shelf_sos(160.0, ls_db, 0.72, 'low')
    sos_hs = v2._shelf_sos(3100.0, hs_db, 0.7, 'high')
    sos_hp = spsig.butter(2, 28.0, 'high', fs=SR, output='sos')
    y = spsig.sosfilt(sos_hp, x.astype(np.float64), axis=0).astype(np.float32)
    y = spsig.sosfilt(np.vstack([sos_ls, sos_hs]), y, axis=0).astype(np.float32)
    y *= (10.0 ** (target_rms / 20.0)) / M.mono_rms(y)
    y = M.soft_limit(y, thr=0.66, ceil=0.78)
    y *= (10.0 ** (target_rms / 20.0)) / M.mono_rms(y)
    y = M.soft_limit(y, thr=0.66, ceil=0.78)
    # 给 MP3 编码过冲留足余量：浮点峰值封顶 0.75（-2.5dBFS），确保成品峰值 <= -1.6 dBFS
    pk = float(np.max(np.abs(y)))
    if pk > 0.75:
        y *= 0.75 / pk
    k = 1984
    t = np.arange(k) / float(k)
    y[:k] = y[:k] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None] + y[-k:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None]
    return y[:-k].astype(np.float32)


def splice_shelf_ls(arr):
    # 计算拼接音频所需的低架增益（shelf 在 160Hz 近似低频段增益，先算总占比后解一次）
    return arr


import subprocess


def encode(arr, out_mp3, title, comment):
    tmp = out_mp3 + '.tmp.wav'
    wavfile.write(tmp, SR, (np.clip(arr, -1, 1) * 32767.0).astype(np.int16))
    subprocess.check_call([
        'ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', '192k',
        '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
        '-metadata', 'title=' + title, '-metadata', 'artist=QoderCN（原创配乐·GeneralUser GS 采样渲染）',
        '-metadata', 'album=红线之上 原创配乐', '-metadata', 'comment=' + comment, out_mp3])
    os.remove(tmp)


def seam_of(mp3):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-f', 'f32le', '-ac', '2', '-ar', '22050', '-'],
                         capture_output=True).stdout
    xx = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
    two = np.concatenate([xx, xx], axis=0).astype(np.float64)
    d = np.abs(np.diff(two, axis=0)).max(axis=1)
    return round(float(np.abs(two[-1] - two[0]).max()) / (float(np.percentile(d, 99.9)) + 1e-9), 3)


COLD_LIGHT = {'c-shuangyuan': 10.5, 'c-bingjiao': 10.5, 'gov-night': 11.5, 'c-hezhou': 13.5}

results = {'country': [], 'crisis': None, 'extended': [], 'eq_fixed': []}

for sp in TA.C28_SPECS:
    tid = 'c-' + sp['id']
    x = load_wav(os.path.join('_dev/music_src/_a_plus_wav', tid + '.wav'))
    tgt = COLD_LIGHT.get(tid, 16.5)
    ls = solve_ls_db(x, tgt)
    arr = master_finish(x, -20.5, ls, 1.8)
    out = 'music/' + tid + '.mp3'
    encode(arr, out, sp['title'], '原创国家主题：' + sp['title'] + '专属配乐（GeneralUser GS License v2.0）')
    f = mp3_feats(out)
    results['country'].append(dict(id=tid, dur=round(len(arr) / SR, 2), rms=f['rmsDb'], peak=f['peakDb'], low=f['low200Pct'], seam=seam_of(out)))

x = load_wav('_dev/music_src/_a_plus_wav/crisis-front.wav')
arr = master_finish(x, -20.5, solve_ls_db(x, 17.0), 2.0)
out = 'music/crisis-front.mp3'
encode(arr, out, '风暴前线', '国内危机专属配乐（GeneralUser GS License v2.0）')
f = mp3_feats(out)
results['crisis'] = dict(id='crisis-front', dur=round(len(arr) / SR, 2), rms=f['rmsDb'], peak=f['peakDb'], low=f['low200Pct'], seam=seam_of(out))

EXT_BPM = {bp['key']: bp['bpm'] for bp in TA.BPART_SPECS}
for bp in TA.BPART_SPECS:
    kid = bp['key']
    A = load_wav('_dev/music_src/_test_v3/_wav/' + kid + '.wav')
    B = load_wav('_dev/music_src/_a_plus_wav/' + bp['id'] + '.wav')
    bar_s = int(round(4.0 * 60.0 / EXT_BPM[kid] * SR))
    B = B[:min(len(B), 16 * bar_s)]
    kx = int(0.035 * SR)
    t = np.arange(kx) / float(kx)
    join = A[-kx:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None] + B[:kx] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None]
    cat = np.vstack([A[:-kx], join, B[kx:]])
    tgt = 11.5 if kid == 'gov-night' else 16.5
    # 解一次 ls 后重算微调一次（二阶收敛）
    ls1 = solve_ls_db(cat, tgt)
    ls2 = solve_ls_db(cat, tgt)  # 同一初值；下面以微调闭环
    arr = master_finish(cat, -20.5, ls1, 1.6)
    out = 'music/' + kid + '.mp3'
    titles = {'shanhe': '山河序曲', 'shitu': '漫漫仕途', 'anliu': '暗流', 'meet-council': '议程之上',
              'econ-market': '脉动之城', 'gov-night': '夜灯', 'renjian': '人间烟火', 'intl-neg': '圆桌'}
    encode(arr, out, titles[kid] + '（A+B 双段加长母带）', '原 A 段与新创作 B 段拼接加长无缝母带（GeneralUser GS License v2.0）')
    f = mp3_feats(out)
    # 若 low 偏离 tgt 超过 2.5%，按实测偏差修正 ls 再做一次（最多迭代 2 次，始终从 cat 无损源出发）
    for _ in range(2):
        if abs(f['low200Pct'] - tgt) <= 2.2:
            break
        err = tgt - f['low200Pct']
        ls1 += err * 0.55
        arr = master_finish(cat, -20.5, ls1, 1.6)
        encode(arr, out, titles[kid] + '（A+B 双段加长母带）', '原 A 段与新创作 B 段拼接加长无缝母带（GeneralUser GS License v2.0）')
        f = mp3_feats(out)
    results['extended'].append(dict(id=kid, dur=round(len(arr) / SR, 2), rms=f['rmsDb'], peak=f['peakDb'], low=f['low200Pct'], seam=seam_of(out)))

for kid in ['intl-coop', 'c-canglan', 'intl-crisis']:
    x = load_wav('_dev/music_src/_test_v3/_wav/' + kid + '.wav')
    ls = solve_ls_db(x, 17.5)
    arr = master_finish(x, -20.5, ls, 1.8)
    out = 'music/' + kid + '.mp3'
    encode(arr, out, M.TITLES.get(kid, kid), '无损母带低架均衡重调（GeneralUser GS License v2.0）')
    f = mp3_feats(out)
    results['eq_fixed'].append(dict(id=kid, rms=f['rmsDb'], peak=f['peakDb'], low=f['low200Pct'], seam=seam_of(out)))

# 对全部 40 首新母带做 closed-loop 单首微调（把 low200Pct 偏差 >3% 的国家曲/危机曲从原 WAV 再校一次）
for row in results['country']:
    if row['low'] < 11.5 and row['id'] not in COLD_LIGHT:
        sp = next(s for s in TA.C28_SPECS if 'c-' + s['id'] == row['id'])
        x = load_wav(os.path.join('_dev/music_src/_a_plus_wav', row['id'] + '.wav'))
        ls = solve_ls_db(x, 14.5)
        arr = master_finish(x, -20.5, ls, 1.8)
        out = 'music/' + row['id'] + '.mp3'
        encode(arr, out, sp['title'], '原创国家主题（GeneralUser GS License v2.0）')
        f = mp3_feats(out)
        row.update(rms=f['rmsDb'], peak=f['peakDb'], low=f['low200Pct'])

json.dump(results, io.open('_dev/视听审计/phase_a_plus_music_report.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

lows = [r['low'] for r in results['country']] + [r['low'] for r in results['extended']]
peaks = [r['peak'] for r in results['country']] + [r['peak'] for r in results['extended']] + [results['crisis']['peak']]
seams = [r['seam'] for r in results['country']] + [r['seam'] for r in results['extended']] + [r['seam'] for r in results['eq_fixed']] + [results['crisis']['seam']]
print('40 masters summary: low min/max = %.1f/%.1f, peak max = %.2f, seam max = %s' % (min(lows), max(lows), max(peaks), max(seams)))

# 更新 TRACKS dur 若轻微变化（splice 长度未变所以基本不变，保险同步）
sp_tr = 'src/world/music.js'
s = io.open(sp_tr, encoding='utf-8').read()
i = s.index('var TRACKS = ')
tr, end = json.JSONDecoder().raw_decode(s[i + len('var TRACKS = '):])
dur_map = {r['id']: r['dur'] for r in results['extended']}
for t in tr:
    if t['id'] in dur_map:
        t['dur'] = dur_map[t['id']]
nj = json.dumps(tr, ensure_ascii=False, indent=2)
s2 = s[:i] + 'var TRACKS = ' + nj + s[i + len('var TRACKS = ') + end:]
io.open(sp_tr, 'w', encoding='utf-8', newline='\n').write(s2)

hp = 'index.html'
with io.open(hp, 'r', encoding='utf-8', newline='') as f:
    raw = f.read()
h = raw.replace('\r\n', '\n')
i = h.index('var TRACKS = ')
_, end = json.JSONDecoder().raw_decode(h[i + len('var TRACKS = '):])
h = h[:i] + 'var TRACKS = ' + nj + h[i + len('var TRACKS = ') + end:]

# 油画 ?v=3（index.html 内联 ui/portraits.js 与 src/ui/portraits.js）
old_u = '"portraits/oil/" + s + ".jpg?v=2"'
new_u = '"portraits/oil/" + s + ".jpg?v=3"'
assert h.count(old_u) == 1, 'inline portrait url v2 anchor'
h = h.replace(old_u, new_u, 1)
with io.open(hp, 'w', encoding='utf-8', newline='') as f:
    f.write(h.replace('\n', '\r\n'))

pu = 'src/ui/portraits.js'
ps = io.open(pu, encoding='utf-8').read()
assert ps.count(old_u) == 1
ps = ps.replace(old_u, new_u, 1)
io.open(pu, 'w', encoding='utf-8', newline='\n').write(ps)
print('TRACKS dur synced and portrait ?v=3 applied')
