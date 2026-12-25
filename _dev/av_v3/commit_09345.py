import os
import subprocess

root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

files = [
    'index.html',
    'src/world/map.js',
    '_dev/av_v3/musicdyn.js',
    '_dev/probe-audit-e2e-v3.mjs',
    '_dev/probe-audit-polish-09345.mjs',
    '_dev/av_v3/apply_polish_09345.py',
    '_dev/av_v3/patch_bar_tween_09345.py',
    '_dev/av_v3/patch_fade_race_09345.py',
]
v45_pngs = [
    '_dev/视听审计/v45_event_signing_banner.png',
    '_dev/视听审计/v45_map_econ_ramp.png',
    '_dev/视听审计/v45_meeting_banner_heads.png',
    '_dev/视听审计/v45_mobile_dock_compact.png',
    '_dev/视听审计/v45_npc_dossier_clean.png',
]
files.extend(v45_pngs)

# 仅纳入本批探针重跑更新的已跟踪 e2e_*.png
tracked = subprocess.run(['git', 'ls-files', '_dev/视听审计/'], cwd=root, capture_output=True, text=True, encoding='utf-8').stdout.splitlines()
import io
for p in tracked:
    if p.startswith('_dev/视听审计/e2e_') and p.endswith('.png'):
        files.append(p)

# 追加交接行
hp = os.path.join(root, '_dev', '接管进度.md')
raw = io.open(hp, 'r', encoding='utf-8', newline='').read()
nl = '\r\n' if '\r\n' in raw else '\n'
line = '- 2026-12-25 · 视听0.93.45「焕彩」二次整改 · index.html、src/world/map.js（精确锚点同步）、_dev/av_v3/musicdyn.js · 修复地图经济16/32省同浅米档（改连续五锚点色阶实测28色）、横幅裁头（184–226px+26%保头）、真变更才动过渡与进度条补间HX.fx、手机音乐36px小圆钮、音乐淡出竞态（crossfadeOutOnly改双槽全停+重开取消旧淡出定时器）；chk.mjs语法0失败（script=81因新增HX.fx块）；7套探针120/120（新增polish 10/10、e2e增至34/34含2竞态） · 截图v45_*.png · 未做：旧清单13~15项仍暂缓'
if '视听0.93.45「焕彩」二次整改' not in raw:
    if not raw.endswith(nl):
        raw += nl
    raw += line + nl
    with io.open(hp, 'w', encoding='utf-8', newline='') as f:
        f.write(raw)
files.append('_dev/接管进度.md')

subprocess.run(['git', 'add', '--'] + files, cwd=root, check=True)
subprocess.run(['git', 'commit', '-m', 'feat 视听0.93.45 焕彩：经济图层连续五锚点色阶、横幅保头与真变更过渡补间、手机音乐小圆钮、音乐淡出双槽全停与重开竞态修复（7套探针120/120）'], cwd=root, check=True)
print(subprocess.run(['git', 'log', '-2', '--oneline'], cwd=root, capture_output=True, text=True, encoding='utf-8').stdout)
