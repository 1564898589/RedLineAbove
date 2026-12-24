import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
p = os.path.join(ROOT, 'index.html')
raw = open(p, 'r', encoding='utf-8', newline='').read()
bad = '    [/工期|检测报告|桩长/, "ent-construction"]\r\n\r\n  /* 外部交付剧情插画'
assert bad in raw, 'pattern not found'
raw = raw.replace(bad, '    [/工期|检测报告|桩长/, "ent-construction"]\r\n  ];\r\n\r\n  /* 外部交付剧情插画', 1)
open(p, 'w', encoding='utf-8', newline='').write(raw)

sp = os.path.join(ROOT, 'src', 'ui', 'scenes.js')
s = open(sp, 'r', encoding='utf-8', newline='\n').read()
bad_lf = '    [/工期|检测报告|桩长/, "ent-construction"]\n\n  /* 外部交付剧情插画'
if bad_lf in s:
    s = s.replace(bad_lf, '    [/工期|检测报告|桩长/, "ent-construction"]\n  ];\n\n  /* 外部交付剧情插画', 1)
    open(sp, 'w', encoding='utf-8', newline='\n').write(s)
print('EV_RULES closing bracket fixed')
