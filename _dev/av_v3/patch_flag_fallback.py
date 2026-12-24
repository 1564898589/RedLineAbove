# -*- coding: utf-8 -*-
import re, os
os.chdir(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))
p = 'index.html'
txt = open(p, encoding='utf-8', newline='').read()
old = 'var svg = (art && co && BY[co.id]) ? art.flagSvg(co.id) : "";\r\n    return \'<span class="itl-flag\''
new = ('var svg = (art && co && BY[co.id]) ? art.flagSvg(co.id) : "";\r\n'
       '    if (!svg && co && co.flag && co.flag.length) svg = \'<svg class="itl-fsvg" viewBox="0 0 320 200" aria-hidden="true"><rect width="320" height="200" fill="\' + co.flag[0] + \'"/><circle cx="160" cy="100" r="34" fill="\' + (co.flag[1] || "#F3EFE6") + \'"/></svg>\';\r\n'
       '    return \'<span class="itl-flag\'')
assert txt.count(old) == 1
txt = txt.replace(old, new, 1)
open(p, 'wb').write(txt.encode('utf-8'))
# sync world/intl.js mirror
m = re.search(r'<script data-build="world/intl\.js">(.*?)</script>', txt, re.S)
body = m.group(1).strip('\r\n').replace('\r\n', '\n') + '\n'
open('src/world/intl.js', 'w', encoding='utf-8', newline='').write(body)
print('flag fallback patched and mirrored')
