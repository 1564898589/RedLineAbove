# -*- coding: utf-8 -*-
import os, glob, subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
hp = os.path.join(ROOT, '_dev', '接管进度.md')
raw = open(hp, 'r', encoding='utf-8', newline='').read()
nl = '\r\n' if '\r\n' in raw else '\n'
line = '- 2026-12-24 · 视听阶段六七验收与正音批（0.93.44 正音）· 修复 musicdyn want() 国际/危机/民生/历史仪式/五年规划/年度述职 6 处缺 file 导致播放层静默不切歌、地图桌面图层栏吸底 · e2e 33/33 + audio 32/32 + portraits 12/12 + hairfix 6/6 + scenes 13/13 + ui-link 13/13（合计109/109） · 截图 e2e_* · 未做：最终审计报告撰写（紧随下一检查点）'
if '0.93.44 正音' not in raw:
    if not raw.endswith(nl):
        raw += nl
    raw += line + nl
    open(hp, 'w', encoding='utf-8', newline='').write(raw)

files = [
    'index.html',
    '_dev/av_v3/musicdyn.js',
    '_dev/av_v3/apply_music_want_fix_09344.py',
    '_dev/av_v3/commit_09344.py',
    '_dev/probe-audit-e2e-v3.mjs',
    '_dev/probe-audit-clean-shots.mjs',
    '_dev/接管进度.md',
]
for p in sorted(glob.glob(os.path.join(ROOT, '_dev', '视听审计', 'e2e_*.png'))):
    files.append(os.path.relpath(p, ROOT).replace('\\', '/'))
extra = os.path.join(ROOT, '_dev', '视听审计', 'shot_k02_3_hair_fixed_ingame.png')
if os.path.exists(extra):
    files.append('_dev/视听审计/shot_k02_3_hair_fixed_ingame.png')

subprocess.run(['git', 'add', '--'] + files, cwd=ROOT, check=True)
subprocess.run(['git', 'commit', '-m', 'fix 视听0.93.44 正音：修复6类高优先事件配乐缺file静默不切（实测播放槽切入）与桌面地图图层栏吸底，E2E 33/33、六项合计109/109'], cwd=ROOT, check=True)
out = subprocess.run(['git', 'log', '-1', '--oneline'], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
print(out.stdout.strip())
