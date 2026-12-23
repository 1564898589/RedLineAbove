# -*- coding: utf-8 -*-
"""Write music/CREDITS.md from the verified render set."""
import json, os
from verify import main, SCENE
from render import REG, ORDER, REPO

HEAD = """# 《红线之上》原创配乐 · 26 首

作者与授权来源：QoderCN 为《红线之上》专门以程序化音频合成创作（2026-12-20），不含任何采样与第三方素材，随本游戏交付并可自由用于本游戏及其宣传。

规格：44.1 kHz 立体声，MP3 128 kbps CBR，单首不超过 1.5 MB，时长 60–150 秒。循环曲目均为“尾接首”无缝循环，循环点为 0.00 秒 ↔ 表中实际时长（文件末尾回到开头，已做等功率交叉淡化）；单次曲目自然收束。

| # | 文件 | 曲名 | 实际时长 | 循环 | 使用场景 | 作者 / 授权 |
|---:|---|---|---:|---|---|---|
"""


def fmt_dur(s):
    return '%.2f 秒' % s


def main_write():
    rows, problems = main()
    lines = [HEAD]
    for i, r in enumerate(rows, 1):
        loop = '循环（尾→首）' if r['loop'] else '单次（自然收束）'
        lines.append('| %d | `music/%s.mp3` | %s | %s | %s | %s | QoderCN 原创 / 随游戏交付 |\n'
                     % (i, r['id'], r['title'], fmt_dur(r['dur']), loop, SCENE[r['id']]))
    lines.append('\n')
    lines.append('说明：每首 MP3 的 ID3 注释同样写有曲名、循环/单次、时长与授权来源；'
                 '另有 `music/manifest.json` 供程序读取。\n')
    out = os.path.join(REPO, 'music', 'CREDITS.md')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(''.join(lines))
    manifest = dict(author='QoderCN', license='原创配乐：由 QoderCN 为《红线之上》专门以程序化音频合成创作（2026-12-20），不含任何采样与第三方素材，随本游戏交付并可自由用于本游戏及其宣传。',
                    format=dict(codec='mp3', sample_rate=44100, channels=2, bitrate_kbps=128),
                    tracks=[dict(id=r['id'], file='music/%s.mp3' % r['id'], title=r['title'], duration=round(r['dur'], 3),
                                 loop=r['loop'], loop_point='end->start' if r['loop'] else None,
                                 scene=r['scene']) for r in rows])
    mout = os.path.join(REPO, 'music', 'manifest.json')
    with open(mout, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print('wrote', out, 'and', mout, 'problems', len(problems))
    return rows, problems


if __name__ == '__main__':
    main_write()