# -*- coding: utf-8 -*-
"""打包 Google Fonts 官方未修改的 Noto Serif SC（SIL OFL 1.1）unicode-range WOFF2 分片到本地 assets/fonts/。
只选择与游戏源码全部用字 + GB2312 一级字库相交的分片；保持字体二进制原样不改名，附官方 OFL 许可证。
"""
import os, re, io, glob, json, time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from fontTools.ttLib import TTFont

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'fonts', 'noto-serif-sc')
os.makedirs(OUT, exist_ok=True)

# 1. 收集字集：index.html + src/**/*.js 出现的所有非控制字符 + ASCII + GB2312 一级常用字（3755 个）
chars = set(chr(c) for c in range(0x20, 0x7F))
for ch in range(0x3000, 0x3040):  # 中文标点与符号区
    chars.add(chr(ch))
for p in [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'src', '**', '*.js'), recursive=True):
    t = io.open(p, encoding='utf-8', errors='ignore').read()
    for c in t:
        if ord(c) >= 0x20 and c not in ('\x7f',):
            chars.add(c)
# GB2312 一级汉字 0xB0A1..0xD7F9
for hi in range(0xB0, 0xD8):
    for lo in range(0xA1, 0xFF):
        try:
            chars.add(bytes([hi, lo]).decode('gb2312'))
        except Exception:
            pass
chars = {c for c in chars if c.strip() != ''}
print('target chars:', len(chars))

# 2. 拉官方 CSS
req = urllib.request.Request('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;700&display=swap',
                             headers={'User-Agent': UA})
css = urllib.request.urlopen(req, timeout=25).read().decode('utf-8')

def parse_ranges(ur):
    out = []
    for part in ur.split(','):
        part = part.strip().upper().replace('U+', '')
        if '-' in part:
            a, b = part.split('-')
            out.append((int(a, 16), int(b, 16)))
        else:
            out.append((int(part, 16), int(part, 16)))
    return out

blocks = []
pat = re.compile(r'@font-face\s*\{([^}]+)\}')
for m in pat.finditer(css):
    body = m.group(1)
    w = int(re.search(r'font-weight:\s*(\d+)', body).group(1))
    ur = re.search(r'unicode-range:\s*([^;]+);', body)
    u = re.search(r'url\((https://[^)]+)\)', body)
    if not (ur and u):
        continue
    ranges = parse_ranges(ur.group(1))
    # 与该分片有交集的目标字
    used = set(c for c in chars if any(a <= ord(c) <= b for a, b in ranges))
    if not used:
        continue
    blocks.append({'w': w, 'ur': ur.group(1).strip(), 'url': u.group(1), 'ranges': ranges, 'used': used})

print('selected slices:', len(blocks), 'by weight:', {w: sum(1 for b in blocks if b['w'] == w) for w in (400, 700)})

def dl(arg):
    i, b = arg
    fn = 'notoserifsc-%d-%03d.woff2' % (b['w'], i)
    p = os.path.join(OUT, fn)
    r = urllib.request.urlopen(urllib.request.Request(b['url'], headers={'User-Agent': UA}), timeout=30).read()
    with open(p, 'wb') as f:
        f.write(r)
    return fn, len(r)

t0 = time.time()
with ThreadPoolExecutor(max_workers=10) as ex:
    files = list(ex.map(dl, list(enumerate(blocks))))
total_bytes = sum(sz for _, sz in files)
print('downloaded bytes total: %.2f MB in %.1fs' % (total_bytes / 1048576.0, time.time() - t0))

# 3. 生成只含本地相对路径的 fonts.css（保留原 unicode-range 与 family 名 Noto Serif SC，font-display: swap）
css_out = ['/* Noto Serif SC (SIL Open Font License 1.1) — Google Fonts 官方未修改 unicode-range 分片本地打包 */']
for i, b in enumerate(blocks):
    fn = files[i][0]
    css_out.append(
        '@font-face{font-family:"Noto Serif SC";font-style:normal;font-weight:%d;font-display:swap;src:url(./%s) format("woff2");unicode-range:%s;}'
        % (b['w'], fn, b['ur'])
    )
io.open(os.path.join(OUT, 'fonts.css'), 'w', encoding='utf-8', newline='\n').write('\n'.join(css_out) + '\n')

# 4. 下载官方 OFL LICENSE（小文件）
lic_url = 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notoserifsc/OFL.txt'
lic = urllib.request.urlopen(urllib.request.Request(lic_url, headers={'User-Agent': UA}), timeout=25).read()
with open(os.path.join(OUT, 'OFL.txt'), 'wb') as f:
    f.write(lic)
assert len(lic) > 3000

# 5. fontTools 校验：游戏源码中出现的全部非 ASCII 汉字是否 100% 被已下载分片覆盖
cov = set()
for fn, _ in files:
    tt = TTFont(os.path.join(OUT, fn))
    cov.update(tt.getBestCmap().keys())
src_cjk = set()
for p in [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'src', '**', '*.js'), recursive=True):
    for c in io.open(p, encoding='utf-8', errors='ignore').read():
        if 0x4E00 <= ord(c) <= 0x9FFF:
            src_cjk.add(ord(c))
missing = sorted(src_cjk - cov)
print('game CJK unique:', len(src_cjk), 'missing in bundled slices:', len(missing), missing[:20])
assert not missing, ('missing game CJK glyphs', missing[:20])

meta = {'family': 'Noto Serif SC', 'license': 'SIL Open Font License 1.1', 'source': 'Google Fonts / notofonts NotoSerifSC',
        'files': len(files), 'bytes': total_bytes, 'gameCjkCovered': len(src_cjk), 'gameCjkMissing': 0}
io.open(os.path.join(ROOT, '_dev', '视听审计', 'webfont_manifest.json'), 'w', encoding='utf-8').write(json.dumps(meta, ensure_ascii=False, indent=2))
print('OK webfont bundle ready', meta)
