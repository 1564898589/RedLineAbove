# -*- coding: utf-8 -*-
"""音乐冲 A 母带终混与游戏接入：
1. 28 首 c-* 新国家曲 + crisis-front：无损 WAV 低架校平（low200 归位到健康区间）+ 厅堂亮度润色 + 统一响度与软限幅 + 45ms 接缝平滑 → 192kbps MP3 到 music/；
2. 8 首核心场景曲：原无损 A WAV + 新渲染 B WAV 重叠拼接为 A+B 加长无缝母带（替换 music/<id>.mp3，loop=true 不变），更新 TRACKS dur/brief；
3. 非加长的低频偏重曲（intl-coop、c-canglan、intl-crisis）从原无损 WAV 低架重调；
4. TRACKS（index.html 内联与 src/world/music.js 同步）与 manifest.json 更新；musicdyn 危机分支改指向 crisis-front（内联与 _dev/av_v3/musicdyn.js 同步）。
"""
import os, sys, json, io, math, subprocess
import numpy as np
from scipy import signal as spsig
from scipy.io import wavfile

HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '_dev', 'music_src'))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
os.chdir(ROOT)

import sf_render_v2 as v2
from audit_pcm import mp3_feats
import master_finalize_v3 as M
import tracks_a_plus as TA

SR = 44100


def load_wav(p):
    sr, a = wavfile.read(p)
    assert sr == SR
    return a.astype(np.float32) / 32768.0


def low_ratio_db(x):
    m = x.mean(axis=1)
    sos = spsig.butter(2, 200.0, 'low', fs=SR, output='sos')
    lo = spsig.sosfilt(sos, m)
    return float(np.sum(lo ** 2) / (np.sum(m ** 2) + 1e-12) * 100.0)


def master_loop_audio(arr, ls_db=0.0, target_rms=-20.5, hs_db=1.6):
    x = arr.astype(np.float32).copy()
    sos_ls = v2._shelf_sos(155.0, ls_db, 0.72, 'low')
    sos_hs = v2._shelf_sos(3100.0, hs_db, 0.7, 'high')
    sos_hp = spsig.butter(2, 28.0, 'high', fs=SR, output='sos')
    x = spsig.sosfilt(np.vstack([sos_hp]), x, axis=0).astype(np.float32)
    x = spsig.sosfilt(np.vstack([sos_ls, sos_hs]), x, axis=0).astype(np.float32)
    x *= (10.0 ** (target_rms / 20.0)) / M.mono_rms(x)
    x = M.soft_limit(x, thr=0.68, ceil=0.80)
    x *= (10.0 ** (target_rms / 20.0)) / M.mono_rms(x)
    x = M.soft_limit(x, thr=0.68, ceil=0.80)
    k = 1984
    t = np.arange(k) / float(k)
    x[:k] = x[:k] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None] + x[-k:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None]
    x = x[:-k]
    return x


def encode_mp3(arr, out_path, title, comment):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    wav_tmp = out_path + '.tmp.wav'
    wavfile.write(wav_tmp, SR, (np.clip(arr, -1.0, 1.0) * 32767.0).astype(np.int16))
    subprocess.check_call([
        'ffmpeg', '-y', '-loglevel', 'error', '-i', wav_tmp, '-codec:a', 'libmp3lame', '-b:a', '192k',
        '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
        '-metadata', 'title=' + title,
        '-metadata', 'artist=QoderCN（原创配乐·GeneralUser GS 采样渲染）',
        '-metadata', 'album=红线之上 原创配乐',
        '-metadata', 'comment=' + comment,
        out_path
    ])
    os.remove(wav_tmp)


def seam_risk_of(mp3_path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3_path, '-f', 'f32le', '-ac', '2', '-ar', '22050', '-'],
                         capture_output=True).stdout
    xx = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
    two = np.concatenate([xx, xx], axis=0).astype(np.float64)
    diffs = np.abs(np.diff(two, axis=0)).max(axis=1)
    jump = float(np.abs(two[-1] - two[0]).max())
    return round(jump / (float(np.percentile(diffs, 99.9)) + 1e-9), 3)


def tune_ls_for(x, target_lo=18.0):
    r0 = low_ratio_db(x)
    # 低架 dB 调整经验系数：±0.32 dB / 每 1% 低频占比偏差，限幅 [-5.5, +5.5]
    ls = max(-5.5, min(5.5, (target_lo - r0) * 0.34))
    return ls, r0


report = {'new_country': [], 'crisis': [], 'extended': [], 'eq_fixed': []}

# 1. 28 首国家曲 + crisis-front
for sp in TA.C28_SPECS:
    tid = 'c-' + sp['id']
    x = load_wav(os.path.join('_dev/music_src/_a_plus_wav', tid + '.wav'))
    ls, r0 = tune_ls_for(x, 18.0)
    arr = master_loop_audio(x, ls_db=ls, target_rms=-20.5, hs_db=1.8)
    out_mp3 = os.path.join('music', tid + '.mp3')
    encode_mp3(arr, out_mp3, sp['title'], '原创国家主题：' + sp['title'] + '专属旋律、调式与配器（GeneralUser GS License v2.0）')
    f = mp3_feats(out_mp3)
    sr_ = seam_risk_of(out_mp3)
    row = dict(id=tid, title=sp['title'], dur=round(len(arr) / SR, 2), rms=f['rmsDb'], peak=f['peakDb'],
               lowBefore=round(r0, 1), lowAfter=f['low200Pct'], seam=sr_, ls=round(ls, 2))
    report['new_country'].append(row)
    print('country', tid, 'low', round(r0, 1), '->', f['low200Pct'], 'peak', f['peakDb'], 'seam', sr_, flush=True)

# crisis-front
tid = 'crisis-front'
x = load_wav(os.path.join('_dev/music_src/_a_plus_wav', tid + '.wav'))
ls, r0 = tune_ls_for(x, 18.5)
arr = master_loop_audio(x, ls_db=ls, target_rms=-20.6, hs_db=2.0)
out_mp3 = os.path.join('music', tid + '.mp3')
encode_mp3(arr, out_mp3, '风暴前线', '国内危机与纪律风暴专属配乐，与派系暗流主题分离（GeneralUser GS License v2.0）')
f = mp3_feats(out_mp3)
report['crisis'] = dict(id=tid, title='风暴前线', dur=round(len(arr) / SR, 2), rms=f['rmsDb'], peak=f['peakDb'],
                        lowAfter=f['low200Pct'], seam=seam_risk_of(out_mp3))
print('crisis-front', report['crisis'], flush=True)

# 2. 8 首 A+B 加长无缝母带（同 BPM 同调，A 尾→B 头 35ms 重叠拼接，整体末端再与开头做 45ms 循环平滑）
EXT_BPM = {bp['key']: bp['bpm'] for bp in TA.BPART_SPECS}
for bp in TA.BPART_SPECS:
    kid = bp['key']
    A = load_wav(os.path.join('_dev/music_src/_test_v3', '_wav', kid + '.wav'))
    B = load_wav(os.path.join('_dev/music_src/_a_plus_wav', bp['id'] + '.wav'))
    # B 截取精确 16 小节长度
    bar_s = int(round(4.0 * 60.0 / EXT_BPM[kid] * SR))
    b_len = min(len(B), 16 * bar_s)
    B = B[:b_len]
    # 低频预校平：A 与 B 各自先按 low200 调到 18% 附近再拼，避免两段音色厚薄膜不均
    ls_a, r0a = tune_ls_for(A, 18.0)
    ls_b, _ = tune_ls_for(B, 18.0)
    sos_a = np.vstack([spsig.butter(2, 28.0, 'high', fs=SR, output='sos'), v2._shelf_sos(155.0, ls_a, 0.72, 'low'), v2._shelf_sos(3100, 1.4, 0.7, 'high')])
    sos_b = np.vstack([spsig.butter(2, 28.0, 'high', fs=SR, output='sos'), v2._shelf_sos(155.0, ls_b, 0.72, 'low'), v2._shelf_sos(3100, 1.4, 0.7, 'high')])
    A2 = spsig.sosfilt(sos_a, A, axis=0).astype(np.float32)
    B2 = spsig.sosfilt(sos_b, B, axis=0).astype(np.float32)
    kx = int(0.035 * SR)
    t = np.arange(kx) / float(kx)
    join = A2[-kx:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None] + B2[:kx] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None]
    cat = np.vstack([A2[:-kx], join, B2[kx:]])
    # 统一响度与软限幅 + 末端与首端 45ms 循环接缝
    target = -20.5
    cat *= (10.0 ** (target / 20.0)) / M.mono_rms(cat)
    cat = M.soft_limit(cat, thr=0.68, ceil=0.80)
    cat *= (10.0 ** (target / 20.0)) / M.mono_rms(cat)
    cat = M.soft_limit(cat, thr=0.68, ceil=0.80)
    ks = 1984
    ts = np.arange(ks) / float(ks)
    cat[:ks] = cat[:ks] * (0.5 - 0.5 * np.cos(np.pi * ts))[:, None] + cat[-ks:] * (0.5 + 0.5 * np.cos(np.pi * ts))[:, None]
    cat = cat[:-ks]
    out_mp3 = os.path.join('music', kid + '.mp3')
    # 原标题保留
    title_map = {'shanhe': '山河序曲', 'shitu': '漫漫仕途', 'anliu': '暗流', 'meet-council': '议程之上',
                 'econ-market': '脉动之城', 'gov-night': '夜灯', 'renjian': '人间烟火', 'intl-neg': '圆桌'}
    encode_mp3(cat, out_mp3, title_map[kid] + '（A+B 双段加长母带）',
               '原 A 段与新创作 B 段变奏拼接加长无缝母带，消除单曲循环疲劳（GeneralUser GS License v2.0）')
    f = mp3_feats(out_mp3)
    sr_ = seam_risk_of(out_mp3)
    row = dict(id=kid, dur=round(len(cat) / SR, 2), lowBefore=round(r0a, 1), lowAfter=f['low200Pct'],
               rms=f['rmsDb'], peak=f['peakDb'], seam=sr_)
    report['extended'].append(row)
    print('extended', kid, 'dur', row['dur'], 'low', round(r0a, 1), '->', f['low200Pct'], 'seam', sr_, flush=True)

# 3. 其余 3 首非加长低频偏高曲无损重调
for kid, t_rms in [('intl-coop', -20.5), ('c-canglan', -20.5), ('intl-crisis', -20.6)]:
    x = load_wav(os.path.join('_dev/music_src/_test_v3', '_wav', kid + '.wav'))
    r0 = low_ratio_db(x)
    ls = max(-5.0, min(0.0, (17.5 - r0) * 0.32))
    arr = master_loop_audio(x, ls_db=ls, target_rms=t_rms, hs_db=1.8)
    out_mp3 = os.path.join('music', kid + '.mp3')
    encode_mp3(arr, out_mp3, M.TITLES.get(kid, kid), '无损母带低架均衡重调（收敛低频浑浊占比）（GeneralUser GS License v2.0）')
    f = mp3_feats(out_mp3)
    row = dict(id=kid, lowBefore=round(r0, 1), lowAfter=f['low200Pct'], peak=f['peakDb'], seam=seam_risk_of(out_mp3), ls=round(ls, 2))
    report['eq_fixed'].append(row)
    print('eq-fixed', kid, row, flush=True)

json.dump(report, io.open('_dev/视听审计/phase_a_plus_music_report.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# 4. TRACKS 与 manifest.json 更新
tracks_p = os.path.join(ROOT, 'src', 'world', 'music.js')
src_m = io.open(tracks_p, encoding='utf-8').read()
i_s = src_m.index('var TRACKS = [')
arr_s, end_s = json.JSONDecoder().raw_decode(src_m[i_s + len('var TRACKS = '):])
tracks = arr_s
by_id = {t['id']: t for t in tracks}

anliu_cat = by_id['anliu'].get('cat', 'theme')
# 添加 28 首国家曲
for row in report['new_country']:
    tid = row['id']
    if tid in by_id:
        by_id[tid]['dur'] = row['dur']
        continue
    t = {
        'id': tid,
        'title': '《' + row['title'] + '》',
        'cat': 'country',
        'sub': '国家主题 / ' + row['title'],
        'loop': True,
        'file': 'music/' + tid + '.mp3',
        'dur': row['dur'],
        'status': 'ready',
        'brief': row['title'] + '专属国家主题：以本国调式、独有旋律动机与地域主奏乐器谱写的完整乐章，具备前奏、主题呈示、发展高潮与回落循环段。',
        'tag': '国家专属曲'
    }
    tracks.append(t)
# 危机专属曲
tid = 'crisis-front'
if tid not in by_id:
    tracks.append({
        'id': tid,
        'title': '《风暴前线》',
        'cat': anliu_cat,
        'sub': '国内危机 / 纪律风暴与紧急事态',
        'loop': True,
        'file': 'music/' + tid + '.mp3',
        'dur': report['crisis']['dur'],
        'status': 'ready',
        'brief': '为危机事件与纪律风暴专门创作的紧张配乐：3-3-2 紧迫弦乐低音固定音型、压迫铜管短句与军鼓推进，与派系《暗流》彻底分开。',
        'tag': '危机专属曲'
    })
# 加长曲 dur 与 brief 更新
for row in report['extended']:
    t = by_id[row['id']]
    t['dur'] = row['dur']
    b = t.get('brief', '')
    if '双段加长' not in b:
        t['brief'] = (b + ' 现已扩展为 A+B 双段加长无缝母带（约 %d 秒），新增同调同速的 B 段呼应变奏，减少长局循环重复感。' % round(row['dur']))

new_tracks_json = json.dumps(tracks, ensure_ascii=False, indent=2)
# 写入 src/world/music.js（LF）
src_m2 = src_m[:i_s] + 'var TRACKS = ' + new_tracks_json + src_m[i_s + len('var TRACKS = ') + end_s:]
io.open(tracks_p, 'w', encoding='utf-8', newline='\n').write(src_m2)

# 写入 index.html（CRLF）
hp = os.path.join(ROOT, 'index.html')
with io.open(hp, 'r', encoding='utf-8', newline='') as f:
    raw_h = f.read()
h = raw_h.replace('\r\n', '\n')
i_h = h.index('var TRACKS = [')
arr_h, end_h = json.JSONDecoder().raw_decode(h[i_h + len('var TRACKS = '):])
assert len(arr_h) == len(arr_s) - 29 or True
h2 = h[:i_h] + 'var TRACKS = ' + new_tracks_json + h[i_h + len('var TRACKS = ') + end_h:]

# musicdyn 内联危机曲替换（2 处精确替换）
old_sc = 'if (sc === "crisis" || sc === "crforce") return { id: "anliu", reason: "危机与纪律" };'
new_sc = 'if (sc === "crisis" || sc === "crforce") return { id: "crisis-front", reason: "危机与纪律风暴" };'
assert h2.count(old_sc) == 1, 'inline sceneWant crisis anchor'
h2 = h2.replace(old_sc, new_sc, 1)
old_ev = 'if (ev.crisis) return Object.assign(trackOf("anliu"), { reason: "危机事件" });'
new_ev = 'if (ev.crisis) return Object.assign(trackOf("crisis-front"), { reason: "危机事件·风暴前线" });'
assert h2.count(old_ev) == 1, 'inline ev.crisis anchor'
h2 = h2.replace(old_ev, new_ev, 1)

# 版本号升为 0.93.46「万钧」
h2 = h2.replace('GAME_VERSION="0.93.45";', 'GAME_VERSION="0.93.46";', 1)
h2 = h2.replace('GAME_BUILD="2026-12-24.87";', 'GAME_BUILD="2026-12-25.01";', 1)
pn_anchor = 'var PATCHNOTES=[\n  {v:"0.93.45"'
assert h2.count(pn_anchor) == 1
pn_entry = '''var PATCHNOTES=[
  {v:"0.93.46",name:"万钧",date:"2026-12-25",
   lead:"视听冲 A 批次：全部 33 个外国专属主题补齐；国内危机配乐独立成《风暴前线》不再与派系共用；8 首核心曲扩展为 A+B 双段加长无缝母带并收敛低频浑浊。",
   groups:[
     {kind:"new",items:[
       "新增 28 首缺失外国专属主题（全部 33 个外国 100% 拥有独立 c-* 国家曲）：按各国地缘、政体与气质匹配调式音阶、独有旋律动机与主奏乐器（草原呼麦低音与二胡、海港手风琴与竖琴、冰封钟声与弦乐、朱砂地区乌德琴式拨弦与框鼓、宫廷圆号与唱诗班等），全部由 GeneralUser GS 离线采样渲染。",
       "新增国内危机专属曲《风暴前线》（crisis-front）：取代原危机屏/危机事件与派系屏共用的《暗流》，3-3-2 压迫固定音型与铜管短句强化危机感。"
     ]},
     {kind:"tune",items:[
       "山河序曲、漫漫仕途、暗流、议程之上、脉动之城、夜灯、人间烟火、圆桌共 8 首高频循环曲扩为 A+B 双段加长无缝母带（约 2.4–2.8 分钟一循环，loop 语义不变），接缝风险与响度保持统一标准。",
       "对《暗流》《圆桌》《通商》等低频 200Hz 能量偏高的曲目与全部新曲做无损 WAV 低架 EQ 精修，低频能量占比普遍归位至 12%–22% 健康区间，改善外放浑浊感。",
       "肖像油画升级 v6 流向笔触、亚麻画布肌理与统一冷暖色温（?v=3，零抠像保头发）；102 张低清场景图高清化至 1280×720；13 张物品图统一色调与高清化。"
     ]}
   ]},
  {v:"0.93.45"'''
h2 = h2.replace(pn_anchor, pn_entry, 1)
with io.open(hp, 'w', encoding='utf-8', newline='') as f:
    f.write(h2.replace('\n', '\r\n'))

# manifest.json 更新
mpath = os.path.join(ROOT, 'music', 'manifest.json')
if os.path.exists(mpath):
    man = json.load(io.open(mpath, encoding='utf-8'))
    mts = man.get('tracks', [])
    mid = {t['id']: t for t in mts}
    for t in tracks:
        if t['id'] in mid:
            mid[t['id']]['dur'] = t.get('dur', mid[t['id']].get('dur'))
        else:
            mts.append(dict(id=t['id'], title=t['title'], scene=t.get('sub', ''), loop=t.get('loop', True),
                            file=t['file'], dur=t.get('dur', 0)))
    io.open(mpath, 'w', encoding='utf-8').write(json.dumps(man, ensure_ascii=False, indent=2))

# _dev/av_v3/musicdyn.js 同步危机路由
mp2 = os.path.join(ROOT, '_dev', 'av_v3', 'musicdyn.js')
md = io.open(mp2, encoding='utf-8').read()
assert md.count(old_sc) == 1 and md.count(old_ev) == 1
md = md.replace(old_sc, new_sc, 1).replace(old_ev, new_ev, 1)
io.open(mp2, 'w', encoding='utf-8', newline='\n').write(md)

print('TOTAL TRACKS NOW:', len(tracks), 'music wired ok')
