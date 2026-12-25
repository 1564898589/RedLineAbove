# -*- coding: utf-8 -*-
"""将 LIB 中剩余 72 张非油画立绘（11 男三档链 + 11 女三档链 + 6 张单档老年）用同一 v6 零抠像管线转为油画。
用法：
  py -3.12 _dev/portrait_oil_v6_expand.py --sample   # 出对比小样供人工目检
  py -3.12 _dev/portrait_oil_v6_expand.py --all      # 小样确认后全量写入 portraits/oil/（不覆盖原 48 张）
"""
import os, sys, time, argparse
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SRC_DIR = os.path.join(ROOT, 'portraits')
OUT_DIR = os.path.join(SRC_DIR, 'oil')
sys.path.insert(0, os.path.join(ROOT, '_dev'))

NEW_ROOTS_FULL = [
    'm01', 'm02', 'm03', 'm04', 'm05', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14',
    'f01', 'f02', 'f03', 'f04', 'f05', 'f09', 'f10', 'f11', 'f12', 'f13', 'f14',
]
NEW_SOLO = ['m06', 'm07', 'm08', 'f06', 'f07', 'f08']
NEW_IDS = [x for r in NEW_ROOTS_FULL for x in (r, r + '_2', r + '_3')] + NEW_SOLO
assert len(NEW_IDS) == 72 and len(set(NEW_IDS)) == 72


def _job(arg):
    i, rid = arg
    import portrait_oil_v6 as v6
    src = os.path.join(SRC_DIR, rid + '.jpg')
    dst = os.path.join(OUT_DIR, rid + '.jpg')
    assert os.path.exists(src), src
    # 使用与 48 张 v6 完全相同的种子序列偏移（避免同参数雷同噪声）
    v6.convert_one_v6(src, dst, 800 + (48 + i) * 7)
    return rid, os.path.getsize(dst)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--sample', action='store_true')
    ap.add_argument('--all', action='store_true')
    a = ap.parse_args()
    t0 = time.time()
    tmp = os.path.join(ROOT, '_dev', '_oil_v6_sample')
    os.makedirs(tmp, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    if a.sample:
        ids = ['m03', 'm03_3', 'f01', 'f01_3', 'f05', 'f09_2', 'm06', 'f08']
        cw, ch = 250, 336
        sheet = Image.new('RGB', (len(ids) * cw, 2 * ch + 30), (28, 32, 38))
        dr = ImageDraw.Draw(sheet)
        for i, rid in enumerate(ids):
            new_p = os.path.join(tmp, 'new_' + rid + '.jpg')
            _job((i, rid))  # 临时产物马上复制到 tmp，随后清理不留在 oil 目录
            dst_oil = os.path.join(OUT_DIR, rid + '.jpg')
            os.replace(dst_oil, new_p)
            im0 = Image.open(os.path.join(SRC_DIR, rid + '.jpg')).convert('RGB').resize((238, 316), Image.LANCZOS)
            im1 = Image.open(new_p).convert('RGB').resize((238, 316), Image.LANCZOS)
            sheet.paste(im0, (i * cw + 6, 24))
            sheet.paste(im1, (i * cw + 6, ch + 26))
            dr.text((i * cw + 8, 4), 'orig ' + rid, fill=(230, 230, 230))
            dr.text((i * cw + 8, ch + 6), 'v6 oil ' + rid, fill=(240, 220, 140))
        sp = os.path.join(ROOT, '_dev', '视听审计', 'oil_new72_sample.jpg')
        sheet.save(sp, 'JPEG', quality=92)
        print('sample sheet ->', sp, '%.1fs' % (time.time() - t0))
    elif a.all:
        with ProcessPoolExecutor(max_workers=6) as ex:
            res = list(ex.map(_job, list(enumerate(NEW_IDS))))
        bad = [r for r, sz in res if sz < 15000]
        print('new oil rendered:', len(res), 'too_small:', bad, 'in %.1fs' % (time.time() - t0))
