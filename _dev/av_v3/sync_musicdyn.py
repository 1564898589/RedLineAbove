# -*- coding: utf-8 -*-
import re, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
p = 'index.html'
txt = open(p, encoding='utf-8', newline='').read()
pat = re.compile(r'(<script data-build="world/musicdyn\.js">)(.*?)(</script>)', re.S)
ms = list(pat.finditer(txt))
assert len(ms) == 1
m = ms[0]
body = open('_dev/av_v3/musicdyn.js', encoding='utf-8', newline='').read().strip().replace('\r\n', '\n').replace('\n', '\r\n')
txt = txt[:m.start()] + m.group(1) + '\r\n' + body + '\r\n' + m.group(3) + txt[m.end():]
open(p, 'wb').write(txt.encode('utf-8'))
print('synced musicdyn into index.html')
