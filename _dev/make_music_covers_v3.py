# -*- coding: utf-8 -*-
"""为 16 首新增曲目离线生成统一风格封面（基于既有摄影油画感原画二次调色构图 + 楷体题签 + 朱印），零 credits。"""
import os
from PIL import Image, ImageEnhance, ImageDraw, ImageFont, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MUS = os.path.join(ROOT, 'assets', 'music')
FONT_KAI = 'C:/Windows/Fonts/simkai.ttf'
if not os.path.exists(FONT_KAI):
    FONT_KAI = 'C:/Windows/Fonts/msyhbd.ttc'

SPECS = [
    # id, base_cover, title, seal, mirror, rgb_mul, brightness, contrast, crop_x, crop_y
    ('gov-night', 'shidai', '夜灯', '夜', True, (0.84, 0.92, 1.14), 0.88, 1.08, 12, 20),
    ('meet-council', 'intl-conf', '议程之上', '议', False, (1.06, 0.98, 0.88), 1.02, 1.10, 20, 10),
    ('econ-market', 'intl-coop', '脉动之城', '商', False, (0.92, 1.04, 1.08), 0.98, 1.14, 16, 24),
    ('hist-moment', 'shanhe', '大潮', '潮', True, (1.10, 1.01, 0.86), 1.02, 1.14, 30, 8),
    ('npc-boss-shadow', 'npc-boss', '引路人·夜雨', '雨', True, (0.78, 0.88, 1.12), 0.78, 1.15, 18, 12),
    ('npc-rival-shadow', 'intl-neg', '对头·逆转', '弈', False, (1.14, 0.86, 0.84), 1.12, 1.18, 14, 22),
    ('npc-family-shadow', 'npc-family', '灯下·凉秋', '秋', True, (1.04, 0.93, 0.78), 0.84, 1.10, 22, 16),
    ('npc-faction-shadow', 'npc-faction', '派系·暗涌', '涌', True, (0.82, 0.88, 1.12), 0.80, 1.22, 26, 10),
    ('npc-mentor-shadow', 'npc-mentor', '老教员·秋深', '秋', False, (1.08, 0.94, 0.78), 0.90, 1.10, 10, 20),
    ('luomu-legacy', 'shanhe', '山河为名', '名', False, (1.08, 1.02, 0.88), 1.04, 1.10, 18, 14),
    ('luomu-success', 'intl-rebuild', '功成身退', '退', False, (1.02, 1.02, 0.94), 1.02, 1.06, 24, 12),
    ('luomu-ideal', 'c-donglan', '初心如愿', '愿', False, (1.08, 1.03, 0.90), 1.08, 1.04, 20, 18),
    ('luomu-blocked', 'anliu', '壮志未酬', '憾', False, (0.88, 0.92, 1.02), 0.86, 1.14, 34, 20),
    ('luomu-peak', 'shanhe', '高处寒', '巅', True, (0.82, 0.92, 1.12), 0.90, 1.12, 36, 28),
    ('luomu-lonely', 'luomu', '灯下独行', '独', False, (0.92, 0.94, 1.08), 1.10, 1.12, 12, 12),
    ('luomu-regret', 'intl-crisis', '晚钟遗恨', '悔', True, (1.10, 0.90, 0.84), 2.35, 1.08, 20, 24),
]

for cid, base, title, seal, mirror, rgb_mul, bright, contrast, cx, cy in SPECS:
    src = Image.open(os.path.join(MUS, base + '.jpg')).convert('RGB')
    big = src.resize((560, 560), Image.LANCZOS)
    im = big.crop((cx, cy, cx + 512, cy + 512))
    if mirror:
        im = ImageOps.mirror(im)
    r, g, b = im.split()
    r = r.point(lambda v, m=rgb_mul[0]: min(255, int(v * m)))
    g = g.point(lambda v, m=rgb_mul[1]: min(255, int(v * m)))
    b = b.point(lambda v, m=rgb_mul[2]: min(255, int(v * m)))
    im = Image.merge('RGB', (r, g, b))
    im = ImageEnhance.Brightness(im).enhance(bright)
    im = ImageEnhance.Contrast(im).enhance(contrast)

    overlay = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for y in range(352, 512):
        a = int(175 * ((y - 352) / 160.0) ** 1.2)
        od.line([(0, y), (512, y)], fill=(18, 24, 32, a))
    im = Image.alpha_composite(im.convert('RGBA'), overlay)

    seal_layer = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    sd = ImageDraw.Draw(seal_layer)
    sx, sy, sw = 28, 28, 48
    sd.rounded_rectangle([sx, sy, sx + sw, sy + sw], radius=6, fill=(166, 50, 40, 238), outline=(246, 236, 218, 230), width=2)
    sd.rectangle([sx + 4, sy + 4, sx + sw - 4, sy + sw - 4], outline=(246, 236, 218, 160), width=1)
    f_seal = ImageFont.truetype(FONT_KAI, 32)
    bb = sd.textbbox((0, 0), seal, font=f_seal)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    sd.text((sx + (sw - tw) / 2 - bb[0], sy + (sw - th) / 2 - bb[1]), seal, font=f_seal, fill=(248, 241, 228, 255))
    im = Image.alpha_composite(im, seal_layer)

    d = ImageDraw.Draw(im)
    f_title = ImageFont.truetype(FONT_KAI, 38 if len(title) <= 5 else 31)
    d.text((30, 440), title, font=f_title, fill=(248, 242, 230, 255), stroke_width=1, stroke_fill=(20, 24, 30, 200))
    d.line([(30, 494), (330, 494)], fill=(190, 64, 48, 230), width=3)
    f_sub = ImageFont.truetype(FONT_KAI, 18)
    sub = '红线之上 · 配乐'
    d.text((482 - d.textlength(sub, font=f_sub), 468), sub, font=f_sub, fill=(228, 218, 198, 225))

    im.convert('RGB').save(os.path.join(MUS, cid + '.jpg'), quality=92, subsampling=0)

ids = [s[0] for s in SPECS]
sh = Image.new('RGB', (4 * 256, 4 * 256), (255, 255, 255))
for i, c in enumerate(ids):
    sh.paste(Image.open(os.path.join(MUS, c + '.jpg')).resize((256, 256), Image.LANCZOS), ((i % 4) * 256, (i // 4) * 256))
sh.save(os.path.join(ROOT, '_dev', '视听审计', 'covers_new16_sheet.jpg'), quality=90)
print('OK 16 covers regenerated, font=', FONT_KAI)
