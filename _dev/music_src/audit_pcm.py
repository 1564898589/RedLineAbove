# -*- coding: utf-8 -*-
"""扫描 music/*.mp3 计算 PCM/频谱指标并与 TRACKS 登记表合并，回写 resource_inventory.json 的 music 数组。

用法：py -3.12 _dev/music_src/audit_pcm.py [--out-json path]
"""
import os, sys, json, re, glob, argparse
import numpy as np
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))


def mp3_feats(path):
    sr_use = 22050
    probe = json.loads(subprocess.run(
        ['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path],
        capture_output=True, text=True).stdout)['streams'][0]
    ch = int(probe['channels'])
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(sr_use), '-'],
        capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, ch)
    mono = x.mean(axis=1)
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    freqs = np.fft.rfftfreq(len(mono), 1.0 / sr_use)
    tot = float(spec.sum()) + 1e-12
    low = float(spec[freqs < 200].sum()) / tot * 100
    cent = float((freqs * spec).sum()) / tot
    n1 = max(1, len(mono) // sr_use)
    fr = np.array([20 * np.log10(np.sqrt(np.mean(mono[i * sr_use:(i + 1) * sr_use] ** 2)) + 1e-9) for i in range(n1)])
    dyn = float(np.percentile(fr, 90) - np.percentile(fr, 10))
    rms = 20 * np.log10(np.sqrt(np.mean(mono ** 2)) + 1e-9)
    peak = 20 * np.log10(np.max(np.abs(x)) + 1e-9)
    if ch == 2:
        side = np.sqrt(np.mean(((x[:, 0] - x[:, 1]) * 0.5) ** 2)) + 1e-9
        mid = np.sqrt(np.mean(mono ** 2)) + 1e-9
        sm = 20 * np.log10(side / mid)
    else:
        sm = -99.0
    return dict(durSec=round(len(mono) / float(sr_use), 2), channels=ch,
                sampleRate=int(probe['sample_rate']), rmsDb=round(float(rms), 2),
                peakDb=round(float(peak), 2), low200Pct=round(low, 1),
                centroidHz=round(cent, 0), dynP90P10=round(dyn, 2),
                sideMidDb=round(float(sm), 2),
                sizeKB=round(os.path.getsize(path) / 1024.0, 1))


def build_tracks():
    src = open(os.path.join(ROOT, 'src', 'world', 'music.js'), encoding='utf-8').read()
    pat = re.compile(
        r'\{\s*id:\s*"([^"]+)",\s*title:\s*"([^"]+)",\s*cat:\s*"([^"]+)",\s*sub:\s*"([^"]*)",\s*loop:\s*(true|false),\s*file:\s*(null|"[^"]+")',
        re.S)
    by_base = {os.path.basename(p)[:-4]: mp3_feats(p) for p in sorted(glob.glob(os.path.join(ROOT, 'music', '*.mp3')))}
    tracks = []
    for m in pat.finditer(src):
        tid, title, cat, sub, loop, fl = m.groups()
        fpath = json.loads(fl) if fl != 'null' else ('music/%s.mp3' % tid)
        if not os.path.exists(os.path.join(ROOT, fpath)):
            alt = 'music/%s.mp3' % tid
            fpath = alt if os.path.exists(os.path.join(ROOT, alt)) else None
        base = os.path.basename(fpath)[:-4] if fpath else None
        pcm = by_base.get(base)
        issues = []
        if pcm:
            if pcm['low200Pct'] > 45:
                issues.append('低频(<200Hz)占比偏高 %.1f%%，手机外放发闷' % pcm['low200Pct'])
            if pcm['dynP90P10'] < 3.0:
                issues.append('动态过平 dynP90P10=%.2fdB，近似持续音床' % pcm['dynP90P10'])
            if pcm['sideMidDb'] < -12 or pcm['channels'] == 1:
                issues.append('立体声宽过窄或为单声道(Side/Mid=%.1fdB)' % pcm['sideMidDb'])
            if pcm['peakDb'] > -3:
                issues.append('峰值偏高 %.2fdBFS' % pcm['peakDb'])
            if pcm['peakDb'] < -6.5:
                issues.append('峰值偏低 %.2fdBFS，曲间落差大' % pcm['peakDb'])
        tracks.append(dict(
            id=tid, title=title, cat=cat, sub=sub, loop=(loop == 'true'), file=fpath,
            onDisk=bool(base), pcm=pcm, issues=issues,
            luomuSections=(['功成名就(0-12s)', '理想实现(12-24s)', '改革受阻(24-36s)',
                            '权力巅峰(36-48s)', '孤独退场(48-60s)', '遗憾离去(60-72s)',
                            '历史留名(72-84s,+2s尾)'] if tid == 'luomu' else None)))
    return tracks


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out-json', default=os.path.join(ROOT, '_dev', '视听审计', 'resource_inventory.json'))
    ap.add_argument('--dump', default=None, help='仅把结果写到指定 JSON，不改 inventory')
    args = ap.parse_args()
    tracks = build_tracks()
    if args.dump:
        json.dump(tracks, open(args.dump, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    else:
        inv = json.load(open(args.out_json, encoding='utf-8'))
        inv['music'] = tracks
        inv['musicInventoryNote'] = ('阶段二补全：阶段一导出脚本漏写 music 数组（空表），'
                                     '按 TRACKS 与磁盘 MP3 用 audit_pcm.py 重算 PCM 指标补齐；并补录 luomu 七段硬拼接结构。')
        json.dump(inv, open(args.out_json, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('tracks=%d onDisk=%d low45=%d dynLt3=%d' % (
        len(tracks), sum(1 for t in tracks if t['onDisk']),
        sum(1 for t in tracks if t['pcm'] and t['pcm']['low200Pct'] > 45),
        sum(1 for t in tracks if t['pcm'] and t['pcm']['dynP90P10'] < 3.0)))
