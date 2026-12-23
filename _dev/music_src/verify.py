# -*- coding: utf-8 -*-
"""Final QA for the 26-track score: specs, levels, loop seams, metadata."""
import json, os, subprocess
import numpy as np
from scipy.io import wavfile
from render import REG, ORDER, OUT_DIR, WAV_DIR, ffprobe, seam_risk

SCENE = {
    'shanhe': '主界面 / 全国地图', 'shitu': '政务 / 干部档案 / 年终考核', 'anliu': '派系 / 督查 / 危机',
    'renjian': '居民家庭 / 民生 / 市井', 'shidai': '历史年表 / 编年史 / 时代政策', 'luomu': '结局（七种）',
    'intl-neg': '谈判 / 国事访问', 'intl-conf': '国际组织 / 多边峰会', 'intl-coop': '贸易 / 投资 / 科技协定',
    'intl-crisis': '国际危机 / 制裁反制', 'intl-war': '战争进行中', 'intl-win': '战胜结算',
    'intl-lose': '失利 / 停火', 'intl-cease': '停火线 / 战线冻结', 'intl-rebuild': '战后重建 / 和平条约',
    'c-donglan': '本国', 'c-veylan': '维朗联邦', 'c-xihe': '曦和', 'c-beiyuan': '北原联合体',
    'c-canglan': '沧澜', 'c-chisha': '赤砂', 'npc-boss': '老领导 / 靠山', 'npc-rival': '对手 / 竞争者',
    'npc-family': '家人 / 配偶 / 子女', 'npc-faction': '五派领袖', 'npc-mentor': '恩师 / 党校教员',
}


def main():
    rows = []
    problems = []
    for tid in ORDER:
        title, loop = REG[tid][2], REG[tid][3]
        mp3 = os.path.join(OUT_DIR, tid + '.mp3')
        wav = os.path.join(WAV_DIR, tid + '.wav')
        if not os.path.exists(mp3):
            problems.append('%s missing mp3' % tid); continue
        info = ffprobe(mp3)
        tags = subprocess.check_output(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', mp3])
        tag = json.loads(tags.decode('utf-8', 'replace')).get('format', {}).get('tags', {})
        spec_ok = (info['ch'] == 2 and info['sr'] == 44100 and 128000 <= info['bitrate'] <= 192000
                   and info['size'] <= 1500000 and 60.0 <= info['dur'] <= 150.0)
        sr, a = wavfile.read(wav)
        a = a.astype(np.float32) / 32768.0
        peak = float(np.max(np.abs(a)))
        rms = float(np.sqrt(np.mean(a.astype(np.float64) ** 2)))
        jump, risk = seam_risk(a)
        if not spec_ok:
            problems.append('%s spec %s' % (tid, info))
        if not tag.get('comment'):
            problems.append('%s missing comment' % tid)
        rows.append(dict(id=tid, title=title, loop=loop, dur=info['dur'], kbps=round(info['bitrate'] / 1000),
                         size=info['size'], peak=peak, rms=rms, jump=jump, risk=risk, spec_ok=spec_ok,
                         scene=SCENE[tid]))
    w = max(len(r['title']) for r in rows)
    print('%-12s %-*s %7s %5s %8s %6s %6s %5s' % ('file', w, 'title', 'sec', 'kbps', 'bytes', 'peak', 'rms', 'seam'))
    for r in rows:
        print('%-12s %-*s %7.2f %5d %8d %6.2f %6.3f %5.2f' % (r['id'], w, r['title'], r['dur'], r['kbps'],
                                                             r['size'], r['peak'], r['rms'], r['risk']))
    print('tracks', len(rows), 'problems', len(problems))
    for p in problems:
        print(' !', p)
    return rows, problems


if __name__ == '__main__':
    main()