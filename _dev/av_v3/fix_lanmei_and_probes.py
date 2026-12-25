import os, io, subprocess
import numpy as np
from scipy.io import wavfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)

# 1. c-lanmei peak fix from lossless WAV
import sys
sys.path.insert(0, os.path.join(ROOT, '_dev', 'music_src'))
import master_finalize_v3 as M
import sf_render_v2 as v2
from audit_pcm import mp3_feats

sr, a = wavfile.read('_dev/music_src/_a_plus_wav/c-lanmei.wav')
x = a.astype(np.float32) / 32768.0
# 已有 WAV 成品直接对 music/c-lanmei.mp3 做一次干净重编码不如从源头调：用无损 WAV 低架略提 + 软限幅更狠一点
sos = v2._shelf_sos(160.0, 6.0, 0.72, 'low')
from scipy import signal as spsig
y = spsig.sosfilt(sos, x.astype(np.float64), axis=0).astype(np.float32)
y *= (10.0 ** (-21.0 / 20.0)) / M.mono_rms(y)
y = M.soft_limit(y, thr=0.62, ceil=0.72)
pk = float(np.max(np.abs(y)))
if pk > 0.67:
    y *= 0.67 / pk
k = 1984
t = np.arange(k) / float(k)
y[:k] = y[:k] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None] + y[-k:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None]
y = y[:-k]
tmp = 'music/c-lanmei.mp3.tmp.wav'
wavfile.write(tmp, 44100, (np.clip(y, -1, 1) * 32767).astype(np.int16))
subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', '192k',
                       '-ar', '44100', '-ac', '2', '-id3v2_version', '3', '-metadata', 'title=澜湄共和国',
                       '-metadata', 'artist=QoderCN（原创配乐·GeneralUser GS 采样渲染）', '-metadata', 'album=红线之上 原创配乐',
                       '-metadata', 'comment=澜湄共和国专属主题（GeneralUser GS License v2.0）', 'music/c-lanmei.mp3'])
os.remove(tmp)
f = mp3_feats('music/c-lanmei.mp3')
print('c-lanmei after fix:', f)
assert f['peakDb'] <= -1.6

# 2. audio probe updates
pa = '_dev/probe-audit-audio-v3.mjs'
s = io.open(pa, encoding='utf-8').read()
print('audio probe total===43 lines:')
for line in s.splitlines():
    if '=== 43' in line or 'crisis' in line or 'country' in line.lower() or 'intl-neg' in line:
        print('  ', line.strip()[:170])
s = s.replace('roomInfo.total === 43 && roomInfo.ready === 43', 'roomInfo.total === 72 && roomInfo.ready === 72')
s = s.replace("['anliu','crisis',{screen:'crisis'}]", "['crisis-front','crisis',{screen:'crisis'}]")
s = s.replace('鉴赏室 43 首全 ready', '鉴赏室 72 首全 ready')
io.open(pa, 'w', encoding='utf-8').write(s)

# 3. e2e probe updates
pe = '_dev/probe-audit-e2e-v3.mjs'
e = io.open(pe, encoding='utf-8').read()
e = e.replace('audioAll.total === 43 && audioAll.ready === 43', 'audioAll.total === 72 && audioAll.ready === 72')
e = e.replace('曲库 43 首全部就位', '曲库 72 首全部就位')
e = e.replace('evBranchPlay[0].st.stId === "anliu"', 'evBranchPlay[0].st.stId === "crisis-front"')
e = e.replace('危机/民生/国际事件配乐修复后均真实切入对应音频槽（anliu / renjian / intl-coop）',
              '危机/民生/国际事件配乐真实切入专属音频槽（crisis-front / renjian / intl-coop）')
io.open(pe, 'w', encoding='utf-8').write(e)

# 打印 audio probe 国家曲相关行以便补充 33 国断言
for line in s.splitlines():
    if 'COUNTRIES' in line or 'c-' in line:
        print('country line:', line.strip()[:180])
