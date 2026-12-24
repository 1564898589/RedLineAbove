# -*- coding: utf-8 -*-
"""油画肖像 url 加 ?v=2 缓存刷新参数，同步内联与 src/ui/portraits.js（LF），更新肖像探针断言，清理临时试验脚本。"""
import os, re, shutil

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IDX = os.path.join(ROOT, 'index.html')
raw = open(IDX, 'r', encoding='utf-8', newline='').read()
assert '\n' not in raw.replace('\r\n', '')

m = re.search(r'<script data-build="ui/portraits\.js">([\s\S]*?)</script>', raw)
assert m
inl_lf = m.group(1).replace('\r\n', '\n')
old_url = 'function url(id) { return (OIL_RE.test(String(id || "")) ? "portraits/oil/" : "portraits/") + id + ".jpg"; }'
new_url = 'function url(id) { var s = String(id || ""); return OIL_RE.test(s) ? "portraits/oil/" + s + ".jpg?v=2" : "portraits/" + s + ".jpg"; }'
assert old_url in inl_lf, 'url pattern not found in inline portraits.js'
inl_lf = inl_lf.replace(old_url, new_url, 1)
raw = raw[:m.start(1)] + inl_lf.replace('\n', '\r\n') + raw[m.end(1):]
open(IDX, 'w', encoding='utf-8', newline='').write(raw)

src_p = os.path.join(ROOT, 'src', 'ui', 'portraits.js')
with open(src_p, 'w', encoding='utf-8', newline='\n') as f:
    f.write(inl_lf.lstrip('\n'))
print('url cache-buster updated and synced to src/ui/portraits.js')

# 更新 probe-audit-portraits-v3.mjs 断言
pp = os.path.join(ROOT, '_dev', 'probe-audit-portraits-v3.mjs')
pt = open(pp, 'r', encoding='utf-8').read()
pt = pt.replace('urlSample[0] === "portraits/oil/k01.jpg" && oilHeads.urlSample[1] === "portraits/oil/m15_3.jpg"',
                'urlSample[0] === "portraits/oil/k01.jpg?v=2" && oilHeads.urlSample[1] === "portraits/oil/m15_3.jpg?v=2"')
open(pp, 'w', encoding='utf-8', newline='\n').write(pt)

# 清理本次调试的临时试验脚本与目录（仅删本批新建的明确路径）
tmp_files = [
    '_dev/fix_oil_hair.py', '_dev/test_oil_v4.py', '_dev/test_bright_bg_seg.py',
    '_dev/update_portrait_oil_v3.py', '_dev/oil_whole_v5.py',
    '_dev/switch_portrait_oil_v5.py', '_dev/fix_oil_helpers.py', '_dev/av_v3/_inspect_scenes.py',
]
tmp_dirs = ['_dev/_oil_v3_check', '_dev/_oil_v4_check', '_dev/_oil_v5_check']
for f in tmp_files:
    fp = os.path.join(ROOT, f)
    if os.path.isfile(fp):
        os.remove(fp)
for d in tmp_dirs:
    dp = os.path.join(ROOT, d)
    if os.path.isdir(dp):
        shutil.rmtree(dp)
print('temp debug scripts/dirs cleaned')
